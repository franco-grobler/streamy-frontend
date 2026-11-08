<script setup lang="ts">
import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import RatingButtons from '@/components/RatingButtons.vue';
import { useRating } from '@/composables/use-rating';
import { ratingsOf } from '@/lib/rating';

const { comment } = defineProps<{ comment: Comment }>();

const api = useApi();
const { ratings, failed, rate } = useRating(
	() => ratingsOf(comment),
	async (rating) =>
		ratingsOf(
			rating === undefined
				? await api.comments.deleteCommentRating(comment.id)
				: await api.comments.setCommentRating(comment.id, { rating }),
		),
);
</script>

<template>
	<RatingButtons :ratings="ratings" :failed="failed" label="Rate this comment" compact @rate="rate" />
</template>
