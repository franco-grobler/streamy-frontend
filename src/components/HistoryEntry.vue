<script setup lang="ts">
import { shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import PlaylistVideo from '@/components/PlaylistVideo.vue';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { formatAge } from '@/lib/format';

const { videoId, watchedAt, now } = defineProps<{
	videoId: string;
	watchedAt: string;
	now: Date;
}>();

/*
 * An entry names its video and no more, so each fetches its own (in PlaylistVideo): a page of history is 1 + N requests,
 * 31 at the default 30. A known trade-off for now.
 * TODO(franco-grobler/streamy-backend#17): the video with each entry, or a batch lookup.
 */
const api = useApi();
/** Whether the entry has been removed; once it has, there is nothing left to ask. */
const removed = shallowRef(false);
const removalFailure = (error: unknown): string => failureMessage('It could not be removed', error);
const { pending, problem, submit } = useSubmission(async () => {
	await api.engagement.deleteHistoryEntry(videoId);
	removed.value = true;
}, removalFailure);

const remove = async (): Promise<void> => {
	if (!removed.value) {
		await submit();
	}
};
</script>

<template>
	<div class="history-entry">
		<p v-if="removed" class="secondary" role="status">Removed from your history.</p>
		<PlaylistVideo v-else :video-id="videoId" :now="now" />
		<p class="when cluster secondary">
			<time :datetime="watchedAt">Watched {{ formatAge(watchedAt, now) }}</time>
			<!-- The button stays the same element through its states, so keyboard focus stays on it once it is done. -->
			<button type="button" class="quiet" :aria-disabled="pending || removed" @click="remove">
				{{ removed ? 'Removed' : 'Remove' }}
			</button>
		</p>
		<p v-if="problem" role="alert">{{ problem }}</p>
	</div>
</template>

<style scoped>
.history-entry {
	display: grid;
	gap: var(--space-2);
}

.when {
	gap: var(--space-4);
}
</style>
