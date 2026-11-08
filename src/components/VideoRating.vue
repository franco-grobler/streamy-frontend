<script setup lang="ts">
import { useApi } from '@/api/plugin';
import type { VideoStats } from '@/api/types';
import RatingButtons from '@/components/RatingButtons.vue';
import { useRating } from '@/composables/use-rating';
import { ratingsOf } from '@/lib/rating';

const { videoId, stats } = defineProps<{
	videoId: string;
	/** The video's counters, with the viewer's own rating when they are signed in. */
	stats: VideoStats;
}>();

const api = useApi();
const { ratings, failed, rate } = useRating(
	() => ratingsOf(stats),
	async (rating) =>
		ratingsOf(
			rating === undefined
				? await api.engagement.deleteVideoRating(videoId)
				: await api.engagement.setVideoRating(videoId, { rating }),
		),
);
</script>

<template>
	<RatingButtons :ratings="ratings" :failed="failed" label="Rate this video" @rate="rate" />
</template>
