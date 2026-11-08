<script setup lang="ts">
import { useApi } from '@/api/plugin';
import PlaylistVideo from '@/components/PlaylistVideo.vue';
import RemoveButton from '@/components/RemoveButton.vue';
import { useRemoval } from '@/composables/use-removal';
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
const removal = useRemoval(async () => api.engagement.deleteHistoryEntry(videoId));
</script>

<template>
	<div class="history-entry">
		<p v-if="removal.state.value === 'removed'" class="secondary" role="status">Removed from your history.</p>
		<PlaylistVideo v-else :video-id="videoId" :now="now" />
		<p class="when cluster secondary">
			<time :datetime="watchedAt">Watched {{ formatAge(watchedAt, now) }}</time>
			<RemoveButton :removal="removal" />
		</p>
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
