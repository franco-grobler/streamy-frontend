<script setup lang="ts">
import { shallowRef } from 'vue';

import type { Comment } from '@/api/types';
import CommentItem from '@/components/CommentItem.vue';
import CommentReplies from '@/components/CommentReplies.vue';
import { formatReplies } from '@/lib/format';

const { comment, now } = defineProps<{
	comment: Comment;
	now: Date;
}>();

const expanded = shallowRef(false);
/** Replies load the first time they are shown, and are kept while hidden. */
const opened = shallowRef(false);

const toggle = (): void => {
	expanded.value = !expanded.value;
	opened.value = true;
};
</script>

<template>
	<div class="comment-thread">
		<CommentItem :comment="comment" :now="now" />
		<!-- A deleted comment still offers its replies: they were written, and answer something. -->
		<template v-if="comment.replyCount">
			<button
				type="button"
				class="toggle quiet"
				:aria-expanded="expanded"
				:aria-controls="`replies-${comment.id}`"
				@click="toggle"
			>
				{{ expanded ? 'Hide replies' : `Show ${formatReplies(comment.replyCount)}` }}
			</button>
			<div v-show="expanded" :id="`replies-${comment.id}`" class="replies">
				<CommentReplies v-if="opened" :comment="comment" :now="now" />
			</div>
		</template>
	</div>
</template>

<style scoped>
.comment-thread {
	display: grid;
	gap: var(--space-2);
}

.toggle,
.replies {
	margin-inline-start: var(--comment-indent);
}

.toggle {
	justify-self: start;
}

.replies {
	display: grid;
	gap: var(--space-3);
}
</style>
