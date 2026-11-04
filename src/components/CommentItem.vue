<script setup lang="ts">
import type { Comment } from '@/api/types';
import { formatAge, formatLikes, formatReplies } from '@/lib/format';

const { comment, now, replyingTo } = defineProps<{
	comment: Comment;
	/** The moment ages are told from, shared by every comment so they agree. */
	now: Date;
	/** For a reply that answers another reply, the handle of the one it answers. */
	replyingTo?: string | undefined;
}>();
</script>

<template>
	<article class="comment">
		<!-- A deleted comment keeps its place, so the replies under it still have something to answer. -->
		<p v-if="comment.state === 'deleted'" class="removed secondary">This comment was deleted.</p>
		<template v-else>
			<img v-if="comment.author?.avatarUrl" class="avatar" :src="comment.author.avatarUrl" alt="" loading="lazy" />
			<div class="body">
				<p class="byline facts">
					<!-- The author is fetched from another module, and a page of comments still comes back without it. -->
					<span class="author">{{ comment.author?.title ?? 'Unknown channel' }}</span>
					<span v-if="comment.author" class="secondary">{{ comment.author.handle }}</span>
					<time class="secondary" :datetime="comment.createdAt">{{ formatAge(comment.createdAt, now) }}</time>
					<span v-if="comment.edited" class="secondary">(edited)</span>
				</p>
				<p v-if="comment.pinned || comment.hearted" class="marks facts secondary">
					<span v-if="comment.pinned">Pinned by the creator</span>
					<span v-if="comment.hearted">Hearted by the creator</span>
				</p>
				<p v-if="replyingTo" class="reply-to secondary">Replying to {{ replyingTo }}</p>
				<p class="text">{{ comment.text }}</p>
				<p class="counts facts secondary">
					<span>{{ formatLikes(comment.likes) }}</span>
					<span v-if="comment.replyCount">{{ formatReplies(comment.replyCount) }}</span>
				</p>
			</div>
		</template>
	</article>
</template>

<style scoped>
/* The avatar's column is kept even without one, so every comment's text lines up. */
.comment {
	display: grid;
	grid-template-columns: var(--space-8) minmax(0, 1fr);
	column-gap: var(--space-3);
}

.body,
.removed {
	display: grid;
	grid-column: 2;
	gap: var(--space-1);
}

.author {
	font-weight: var(--weight-semibold);
}

/* Commenters break their text into lines, and paste long links: the breaks are kept, the links wrap. */
.text {
	overflow-wrap: anywhere;
	white-space: pre-line;
}
</style>
