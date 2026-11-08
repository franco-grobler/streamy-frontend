<script setup lang="ts">
import { computed, shallowRef, useId, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import LoadFailure from '@/components/LoadFailure.vue';
import SubmitForm from '@/components/SubmitForm.vue';
import { useAsync } from '@/composables/use-async';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { useOwnerOnly } from '@/composables/use-studio-video';
import { uploadObject } from '@/lib/put-object';

const { videoId } = defineProps<{
	/** The video whose thumbnail is shown and changed. */
	videoId: string;
}>();

/** The API's limit on a custom thumbnail: 2 MiB. */
const MAX_BYTES = 2_097_152;

/** A file that cannot be a thumbnail, and why. */
class NotAThumbnailError extends Error {
	public constructor() {
		super('A thumbnail is a JPEG image of at most 2 MB.');
		this.name = 'NotAThumbnailError';
	}
}

const api = useApi();
const ownerOnly = useOwnerOnly();
const { state, reload } = useAsync(async () => api.video.listThumbnails(videoId));
const shown = computed(() =>
	state.value.status === 'ready' ? state.value.data.items.find((thumbnail) => thumbnail.selected) : undefined,
);

const fileId = useId();
const hintId = `${fileId}-hint`;
const input = useTemplateRef<HTMLInputElement>('file');
/** Renders the file field anew once its image is used, so the form no longer holds it. */
const fieldKey = shallowRef(0);
/** What the last change did, once it is done. */
const done = shallowRef<string>();

/**
 * Says the change is done, and loads the thumbnails again on their own: if that fails, it is said as a load failure,
 * with its own retry, rather than as the change failing.
 */
const changed = (what: string): void => {
	done.value = what;
	void reload();
};

/** Sends the chosen image, then makes it the thumbnail. */
const useChosen = async (): Promise<void> => {
	const file = input.value?.files?.item(0);
	if (!file) {
		return;
	}
	if (file.type !== 'image/jpeg' || file.size > MAX_BYTES) {
		throw new NotAThumbnailError();
	}
	await ownerOnly(async () => {
		const objectKey = await uploadObject(
			async () => api.video.createThumbnailUpload(videoId, { contentType: 'image/jpeg', sizeBytes: file.size }),
			file,
		);
		await api.video.setThumbnail(videoId, { objectKey });
	});
	fieldKey.value += 1;
	changed('Thumbnail changed.');
};

/** Why the image could not be used, in the viewer's words. */
const reason = (error: unknown): string =>
	error instanceof NotAThumbnailError ? error.message : failureMessage('The thumbnail could not be changed', error);

const upload = useSubmission(async () => {
	done.value = undefined;
	await useChosen();
}, reason);
const revert = useSubmission(async () => {
	done.value = undefined;
	await ownerOnly(async () => api.video.deleteThumbnail(videoId));
	changed('Back to the thumbnail made from the video.');
}, reason);
</script>

<template>
	<section class="thumbnails" aria-labelledby="thumbnails-title">
		<h2 id="thumbnails-title">Thumbnail</h2>
		<p v-if="state.status === 'loading'" role="status">Loading the thumbnail…</p>
		<LoadFailure v-else-if="state.status === 'error'" what="The thumbnail" :error="state.error" @retry="reload" />
		<img v-else-if="shown" class="shown well" :src="shown.url" alt="The thumbnail shown now" />
		<p v-else class="secondary">No thumbnail yet: one is made from the video once it has been processed.</p>
		<div v-if="shown?.kind === 'uploaded'" class="notice">
			<p v-if="revert.problem.value" role="alert">{{ revert.problem.value }}</p>
			<button type="button" class="quiet" :aria-disabled="revert.pending.value" @click="revert.submit">
				Use a thumbnail made from the video instead
			</button>
		</div>
		<SubmitForm
			label="Use this image"
			busy-label="Uploading…"
			:pending="upload.pending.value"
			:problem="upload.problem.value"
			@submit="upload.submit"
		>
			<div class="form-field">
				<label class="field-label" :for="fileId">Your own thumbnail</label>
				<p :id="hintId" class="secondary">A JPEG image of at most 2 MB; 1280 x 720 suits most screens.</p>
				<input
					:id="fileId"
					:key="fieldKey"
					ref="file"
					class="field"
					name="thumbnail"
					type="file"
					accept="image/jpeg"
					required
					:aria-describedby="hintId"
				/>
			</div>
		</SubmitForm>
		<p v-if="done" role="status">{{ done }}</p>
	</section>
</template>

<style scoped>
.shown {
	inline-size: 100%;
	max-inline-size: var(--card-min-inline);
	aspect-ratio: 16 / 9;
	object-fit: cover;
}
</style>
