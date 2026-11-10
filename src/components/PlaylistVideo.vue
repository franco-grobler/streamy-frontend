<script setup lang="ts">
import { isAgeRestricted, isNotFound } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import VideoRow from '@/components/VideoRow.vue';
import { useAsync } from '@/composables/use-async';

const { videoId, playlistId, now } = defineProps<{
	videoId: string;
	/** The playlist the video is watched within, if any. */
	playlistId?: string | undefined;
	now: Date;
}>();

const api = useApi();
// A playlist's items name their videos and nothing more, and the API has no batch lookup: each fetches its own.
const { state } = useAsync(
	async () => api.video.getVideo(videoId),
	() => videoId,
);
</script>

<template>
	<VideoRow
		v-if="state.status === 'ready'"
		:video-id="videoId"
		:playlist-id="playlistId"
		:title="state.data.title"
		:thumbnail-url="state.data.thumbnailUrl"
		:duration-seconds="state.data.durationSeconds"
		:published-at="state.data.publishedAt"
		:now="now"
	/>
	<p v-else-if="state.status === 'loading'" class="secondary">Loading the video…</p>
	<p v-else-if="isNotFound(state.error)" class="secondary">This video is unavailable.</p>
	<p v-else-if="isAgeRestricted(state.error)" class="secondary">
		This video is age-restricted, and restricted mode hides it from you.
	</p>
	<p v-else class="secondary">This video could not be loaded.</p>
</template>
