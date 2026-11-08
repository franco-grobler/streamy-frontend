<script setup lang="ts">
import { computed, shallowRef, useId, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import type { CaptionTrack } from '@/api/types';
import ConfirmDeletion from '@/components/ConfirmDeletion.vue';
import { failureMessage, unlessGone, useDeletion, useSubmission } from '@/composables/use-form';
import { useOwnerOnly } from '@/composables/use-studio-video';
import { captionProblem, sendCaptionFile } from '@/lib/caption-files';
import type { DeepReadonly } from '@/lib/deep-readonly';

const { videoId, track } = defineProps<{
	/** The video the track belongs to. */
	videoId: string;
	track: DeepReadonly<CaptionTrack>;
}>();

const emit = defineEmits<{ changed: [] }>();

const api = useApi();
const ownerOnly = useOwnerOnly();
const fileId = useId();
const input = useTemplateRef<HTMLInputElement>('file');
/**
 * Renders the file field anew after each try at a replacement, done or not: the field sends on `change`, which choosing
 * the same file again would not fire.
 */
const fieldKey = shallowRef(0);
/** What the track goes by in its row: its name, or else its language. */
const name = computed(() => track.label ?? track.language);

/** Sends `file` to storage, then makes it the track, under the name it has. */
const replace = async (file: Readonly<File>): Promise<void> => {
	await ownerOnly(async () => {
		const objectKey = await sendCaptionFile(api, { videoId, language: track.language }, file);
		await api.video.replaceCaption(videoId, track.language, {
			objectKey,
			...(track.label === undefined ? {} : { label: track.label }),
		});
	});
};

/** Why a replacement failed, in the viewer's words. */
const replaceProblem = (failure: unknown): string =>
	captionProblem(failure, (cause: unknown) => failureMessage('The track could not be saved', cause));

const replacing = useSubmission(async () => {
	const file = input.value?.files?.item(0);
	try {
		if (file) {
			await replace(file);
			emit('changed');
		}
	} finally {
		fieldKey.value += 1;
	}
}, replaceProblem);

const removing = useDeletion(
	(error) => failureMessage('The track could not be removed', error),
	async () => {
		// One already gone (removed in another tab, say) is as good as removed.
		await unlessGone(async () => ownerOnly(async () => api.video.deleteCaption(videoId, track.language)));
		emit('changed');
	},
);
const { asking } = removing;
</script>

<template>
	<li class="track">
		<div>
			<p class="name">{{ name }}</p>
			<p class="secondary">{{ track.automatic ? `${track.language}, made automatically` : track.language }}</p>
		</div>
		<!-- Each control is named for its track, so a list of them read out says which one each changes. -->
		<div class="cluster actions">
			<label class="replace" :for="fileId">Replace with another file</label>
			<input
				:id="fileId"
				:key="fieldKey"
				ref="file"
				class="field file"
				type="file"
				accept=".vtt,text/vtt"
				:aria-label="`Replace with another file for the ${name} track`"
				:aria-disabled="replacing.pending.value"
				@change="replacing.submit"
			/>
			<button
				type="button"
				class="quiet"
				aria-haspopup="dialog"
				:aria-label="`Remove the ${name} track`"
				@click="asking = true"
			>
				Remove
			</button>
		</div>
		<p v-if="replacing.problem.value" role="alert">{{ replacing.problem.value }}</p>
		<ConfirmDeletion
			v-model:open="asking"
			:title="`Remove the “${name}” track?`"
			confirm-label="Remove track"
			:pending="removing.pending.value"
			:problem="removing.problem.value"
			@confirm="removing.submit"
		>
			<p>Viewers can no longer choose it, and it cannot be brought back.</p>
		</ConfirmDeletion>
	</li>
</template>

<style scoped>
.track {
	display: grid;
	gap: var(--space-2);
}

.name {
	font-weight: var(--weight-semibold);
}

.actions {
	gap: var(--space-4);
}

/* A file field is wider than a phone's column until it takes the row's width. */
.file {
	inline-size: 100%;
}
</style>
