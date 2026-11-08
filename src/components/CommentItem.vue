<script setup lang="ts">
import { RouterLink } from 'vue-router';

import type { Comment } from '@/api/types';
import { formatAge, formatLikes, formatReplies } from '@/lib/format';
import { RouteName } from '@/router/routes';

const { comment, now, replyingTo } = defineProps<{
	comment: Comment;
	/** The moment ages are told from, shared by every comment so they agree. */
	now: Date;
	/** For a reply that answers another reply, the handle of the one it answers. */
	replyingTo?: string | undefined;
}>();
</script>

<template>
	<article class="comment gutter-row">
		<!-- A deleted comment keeps its place, so the replies under it still have something to answer. -->
		<p v-if="comment.state === 'deleted'" class="removed secondary">This comment was deleted.</p>
		<template v-else>
			<img v-if="comment.author?.avatarUrl" class="avatar" :src="comment.author.avatarUrl" alt="" loading="lazy" />
			<div class="body">
				<p class="byline facts">
					<!-- The author is fetched from another module, and a page of comments still comes back without it. -->
					<span class="author">
						<RouterLink
							v-if="comment.author"
							class="plain-link"
							:to="{ name: RouteName.Channel, params: { handle: comment.author.handle } }"
						>
							{{ comment.author.title }}
						</RouterLink>
						<template v-else>Unknown channel</template>
					</span>
					<span v-if="comment.author" class="secondary">{{ comment.author.handle }}</span>
					<time class="secondary" :datetime="comment.createdAt">{{ formatAge(comment.createdAt, now) }}</time>
					<span v-if="comment.edited" class="secondary">(edited)</span>
				</p>
				<p v-if="comment.pinned || comment.hearted" class="marks facts secondary">
					<span v-if="comment.pinned">Pinned by the creator</span>
					<span v-if="comment.hearted">Hearted by the creator</span>
				</p>
				<p v-if="replyingTo" class="reply-to secondary">Replying to {{ replyingTo }}</p>
				<p class="text as-typed">{{ comment.text }}</p>
				<p class="counts facts secondary">
					<span>{{ formatLikes(comment.likes) }}</span>
					<span v-if="comment.replyCount">{{ formatReplies(comment.replyCount) }}</span>
				</p>
				<p v-if="comment.state === 'held'" class="secondary">
					Held for review: the channel sees it before anyone else does.
				</p>
				<slot name="actions" />
			</div>
		</template>
	</article>
</template>

<style scoped>
.body,
.removed {
	display: grid;
	grid-column: 2;
	gap: var(--space-1);
}

.author {
	font-weight: var(--weight-semibold);
}
</style>
