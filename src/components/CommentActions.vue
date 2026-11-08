<script setup lang="ts">
import type { Comment } from '@/api/types';
import CommentRating from '@/components/CommentRating.vue';
import CommentReport from '@/components/CommentReport.vue';

const { comment } = defineProps<{ comment: Comment }>();

const emit = defineEmits<{
	/** The viewer asked to answer the comment. */
	reply: [];
}>();
</script>

<template>
	<div class="comment-actions cluster">
		<CommentRating :comment="comment" />
		<button type="button" class="quiet reply" @click="emit('reply')">Reply</button>
		<CommentReport :comment="comment" />
	</div>
</template>

<style scoped>
.comment-actions {
	gap: var(--space-2) var(--space-4);
}
</style>
