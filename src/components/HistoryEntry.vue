<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { useApi } from '@/api/plugin';
import type { HistoryItem } from '@/api/types';
import RemoveButton from '@/components/RemoveButton.vue';
import VideoRow from '@/components/VideoRow.vue';
import { useRemoval } from '@/composables/use-removal';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { formatAge } from '@/lib/format';
import { watchLocation } from '@/router/locations';

// The history describes each entry's video itself, so a page of it is one request.
const { entry, now } = defineProps<{
	entry: DeepReadonly<HistoryItem>;
	now: Date;
}>();

const api = useApi();
const removal = useRemoval(async () => api.engagement.deleteHistoryEntry(entry.videoId));
</script>

<template>
	<div class="history-entry">
		<p v-if="removal.state.value === 'removed'" class="secondary" role="status">Removed from your history.</p>
		<!-- Kept, so it can still be removed, but not described: it may have been made private. -->
		<p v-else-if="entry.unavailable" class="secondary">This video is unavailable.</p>
		<VideoRow
			v-else-if="entry.video"
			:video-id="entry.videoId"
			:title="entry.video.title"
			:thumbnail-url="entry.video.thumbnailUrl"
			:duration-seconds="entry.video.durationSeconds"
			:channel="
				entry.video.channelTitle === undefined
					? undefined
					: { id: entry.video.channelId, title: entry.video.channelTitle }
			"
			:published-at="entry.video.publishedAt"
			:now="now"
		/>
		<!-- Neither the video nor whether it may still be watched was known just then: the entry as stored, with its link. -->
		<p v-else class="secondary">
			This video's details could not be loaded, and it may no longer be available.
			<RouterLink :to="watchLocation(entry.videoId)">Watch it</RouterLink>
		</p>
		<p class="when cluster secondary">
			<time :datetime="entry.watchedAt">Watched {{ formatAge(entry.watchedAt, now) }}</time>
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
