<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue';

import { useApi } from '@/api/plugin';
import type { Video } from '@/api/types';
import SubmitForm from '@/components/SubmitForm.vue';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { useOwnerOnly, type VideoEditorEmits, type VideoEditorProps } from '@/composables/use-studio-video';
import { formatDateTime } from '@/lib/format';
import { fromLocalInput, toLocalInput } from '@/lib/local-time';
import { VISIBILITY_LABELS } from '@/lib/video-status';

const { video } = defineProps<VideoEditorProps>();

const emit = defineEmits<VideoEditorEmits>();

/** What each visibility means for the people who might watch. */
const VISIBILITY_HINTS: Readonly<Record<Video['visibility'], string>> = {
	public: 'Anyone can find it and watch it.',
	unlisted: 'Anyone with the link can watch it. It is not shown in search or on your channel.',
	private: 'Only you can watch it.',
};

/** The states a video can be published from: it has a file, and nothing has gone wrong with it. */
const PUBLISHABLE: ReadonlySet<Video['status']> = new Set(['uploaded', 'processing', 'ready']);

/** A time to publish at that is missing or already past. */
class NotAheadError extends Error {
	public constructor() {
		super('The time to publish at is not ahead.');
		this.name = 'NotAheadError';
	}
}

const api = useApi();
const ownerOnly = useOwnerOnly();
const visibility = shallowRef(video.visibility);
const when = shallowRef<'now' | 'later'>(video.scheduledAt === undefined ? 'now' : 'later');
const at = shallowRef(video.scheduledAt === undefined ? '' : toLocalInput(video.scheduledAt));
const done = shallowRef<string>();
const publishing = computed(() => PUBLISHABLE.has(video.status));
const whenId = useId();

/** Publishes now, or as soon as it is ready, saying which. */
const publishNow = async (): Promise<Video> => {
	const published = await api.video.publishVideo(video.id, { visibility: visibility.value });
	done.value = published.status === 'published' ? 'Published.' : 'It will be published as soon as it is ready.';
	return published;
};

/** Schedules it for the time chosen, which must be ahead. */
const schedule = async (): Promise<Video> => {
	const moment = fromLocalInput(at.value);
	if (moment === undefined || moment.getTime() <= Date.now()) {
		throw new NotAheadError();
	}
	const scheduledAt = moment.toISOString();
	const scheduled = await api.video.publishVideo(video.id, { visibility: visibility.value, scheduledAt });
	done.value = `Scheduled for ${formatDateTime(scheduledAt)}.`;
	return scheduled;
};

/** Changes who may see it, leaving when it goes out alone. */
const changeVisibility = async (): Promise<Video> => {
	const changed = await api.video.setVisibility(video.id, { visibility: visibility.value });
	done.value = 'Visibility saved.';
	return changed;
};

const save = async (): Promise<Video> => {
	if (!publishing.value) {
		return changeVisibility();
	}
	return when.value === 'now' ? publishNow() : schedule();
};

/** Why it could not be saved, in the viewer's words. */
const reason = (error: unknown): string =>
	error instanceof NotAheadError
		? 'Choose a time to publish it that is still ahead.'
		: failureMessage('It could not be saved', error);

const { pending, problem, submit } = useSubmission(async () => {
	done.value = undefined;
	emit('saved', await ownerOnly(save));
}, reason);

const label = computed(() => {
	if (!publishing.value) {
		return 'Save visibility';
	}
	return when.value === 'now' ? 'Publish' : 'Schedule';
});
</script>

<template>
	<section class="publishing" aria-labelledby="publishing-title">
		<h2 id="publishing-title">{{ publishing ? 'Publishing' : 'Visibility' }}</h2>
		<p v-if="video.scheduledAt" class="secondary">Scheduled for {{ formatDateTime(video.scheduledAt) }}.</p>
		<SubmitForm :label="label" busy-label="Saving…" :pending="pending" :problem="problem" @submit="submit">
			<fieldset class="options">
				<legend class="field-label">Who can see it</legend>
				<label v-for="(name, option) in VISIBILITY_LABELS" :key="option" class="check">
					<input v-model="visibility" type="radio" name="visibility" :value="option" />
					<span>
						{{ name }}
						<span class="secondary hint">{{ VISIBILITY_HINTS[option] }}</span>
					</span>
				</label>
			</fieldset>
			<fieldset v-if="publishing" class="options">
				<legend class="field-label">When</legend>
				<label class="check">
					<input v-model="when" type="radio" name="when" value="now" />
					<span>Now, or as soon as it is ready</span>
				</label>
				<label class="check">
					<input v-model="when" type="radio" name="when" value="later" />
					<span>At a set time</span>
				</label>
				<template v-if="when === 'later'">
					<label class="field-label" :for="whenId">Publish at</label>
					<input :id="whenId" v-model="at" class="field" type="datetime-local" name="scheduledAt" required />
				</template>
			</fieldset>
		</SubmitForm>
		<p v-if="done" role="status">{{ done }}</p>
	</section>
</template>

<style scoped>
/* A choice that explains itself: its words and their hint line up with the radio's first line. */
.check {
	align-items: baseline;
}

.hint {
	display: block;
}
</style>
