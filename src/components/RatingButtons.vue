<script setup lang="ts">
import { formatCount } from '@/lib/format';
import type { Rating, Ratings } from '@/lib/rating';

const {
	ratings,
	failed,
	label,
	compact = false,
} = defineProps<{
	ratings: Ratings;
	/** Whether the last rating could not be saved. */
	failed: boolean;
	/** What is being rated, for screen readers: "Rate this video". */
	label: string;
	/** Smaller, for a rating among other content, such as a comment's. */
	compact?: boolean;
}>();

const emit = defineEmits<{ rate: [choice: Rating] }>();
</script>

<template>
	<div class="rating-buttons cluster" role="group" :aria-label="label">
		<!-- The labels stay put while aria-pressed says whether each is on. Dislikes are counted, not shown. -->
		<button
			type="button"
			class="pill"
			:class="{ 'small-pill': compact }"
			:aria-pressed="ratings.viewerRating === 'like'"
			@click="emit('rate', 'like')"
		>
			Like <span class="count">{{ formatCount(ratings.likes) }}</span>
		</button>
		<button
			type="button"
			class="pill"
			:class="{ 'small-pill': compact }"
			:aria-pressed="ratings.viewerRating === 'dislike'"
			@click="emit('rate', 'dislike')"
		>
			Dislike
		</button>
		<p v-if="failed" class="secondary" role="alert">Your rating could not be saved. Try again.</p>
	</div>
</template>

<style scoped>
.rating-buttons {
	gap: var(--space-2);
}

.small-pill {
	font-size: var(--text-sm);
}
</style>
