<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import CommentItem from '@/components/CommentItem.vue';
import { usePages } from '@/composables/use-pages';

const { videoId } = defineProps<{ videoId: string }>();

const api = useApi();
const { items, status, hasMore, loadMore } = usePages(
	async (query) => api.comments.listComments(videoId, query),
	() => videoId,
);
const now = new Date();
const list = useTemplateRef<HTMLOListElement>('list');

/*
 * One button asks for more comments, says when they are loading, and offers to try again. It stays the same element
 * while the page loads, so keyboard focus stays on it; once the page arrives, focus moves to its first comment.
 */
const label = computed(() => {
	if (status.value === 'error') {
		return 'Try again';
	}
	return status.value === 'loading' ? 'Loading comments…' : 'Show more comments';
});

const showMore = async (): Promise<void> => {
	if (status.value === 'loading') {
		return;
	}
	const shown = items.value.length;
	await loadMore();
	await nextTick();
	// Reading carries on from the first new comment, and the button goes with the last page.
	list.value?.querySelectorAll<HTMLElement>(':scope > li')[shown]?.focus();
};
</script>

<template>
	<section class="video-comments" aria-labelledby="comments-title">
		<h2 id="comments-title">Comments</h2>
		<ol v-if="items.length > 0" ref="list" class="comment-list" role="list">
			<li v-for="comment in items" :key="comment.id" tabindex="-1">
				<CommentItem :comment="comment" :now="now" />
			</li>
		</ol>
		<p v-else-if="status === 'loading'" role="status">Loading comments…</p>
		<p v-else-if="status === 'ready'">No comments yet.</p>
		<p v-if="status === 'error'" role="alert">
			{{ items.length === 0 ? 'The comments' : 'More comments' }} could not be loaded. Check your connection and try
			again.
		</p>
		<button
			v-if="status === 'error' || (items.length > 0 && hasMore)"
			type="button"
			class="more"
			:aria-disabled="status === 'loading'"
			@click="showMore"
		>
			{{ label }}
		</button>
	</section>
</template>

<style scoped>
.comment-list {
	display: grid;
	gap: var(--space-6);
}

.more {
	justify-self: start;
}
</style>
