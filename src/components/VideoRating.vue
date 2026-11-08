<script setup lang="ts">
import { shallowRef, watch } from 'vue';

import { useApi } from '@/api/plugin';
import type { VideoStats } from '@/api/types';
import { useOptimisticChange } from '@/composables/use-optimistic-change';
import { formatCount } from '@/lib/format';
import { type Rating, type Ratings, ratingsOf, withRating } from '@/lib/rating';

const { videoId, stats } = defineProps<{
	videoId: string;
	/** The video's counters, with the viewer's own rating when they are signed in. */
	stats: VideoStats;
}>();

const api = useApi();
const { failed, change } = useOptimisticChange();

const ratings = shallowRef<Ratings>(ratingsOf(stats));
watch(
	() => stats,
	(next) => {
		ratings.value = ratingsOf(next);
	},
);

/** Shows the rating at once, saves it, and puts back what was shown if it cannot be saved. Pressed again, takes it back. */
const rate = async (choice: Rating): Promise<void> => {
	const rating = ratings.value.viewerRating === choice ? undefined : choice;
	await change(
		(): (() => void) => {
			const before = ratings.value;
			ratings.value = withRating(before, rating);
			return () => {
				ratings.value = before;
			};
		},
		async () => {
			const saved =
				rating === undefined
					? await api.engagement.deleteVideoRating(videoId)
					: await api.engagement.setVideoRating(videoId, { rating });
			ratings.value = ratingsOf(saved);
		},
	);
};
</script>

<template>
	<div class="video-rating cluster" role="group" aria-label="Rate this video">
		<!-- The labels stay put while aria-pressed says whether each is on. Dislikes are counted, not shown. -->
		<button type="button" class="pill" :aria-pressed="ratings.viewerRating === 'like'" @click="rate('like')">
			Like <span class="count">{{ formatCount(ratings.likes) }}</span>
		</button>
		<button type="button" class="pill" :aria-pressed="ratings.viewerRating === 'dislike'" @click="rate('dislike')">
			Dislike
		</button>
		<p v-if="failed" class="secondary" role="alert">Your rating could not be saved. Try again.</p>
	</div>
</template>

<style scoped>
.video-rating {
	gap: var(--space-2);
}
</style>
