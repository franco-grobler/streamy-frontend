<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import CommentActions from '@/components/CommentActions.vue';
import CommentForm from '@/components/CommentForm.vue';
import CommentItem from '@/components/CommentItem.vue';
import CommentReplies from '@/components/CommentReplies.vue';
import { useSignInFirst } from '@/composables/use-sign-in-first';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { formatReplies } from '@/lib/format';

const { comment, now } = defineProps<{
	comment: Comment;
	now: Date;
}>();

const api = useApi();
const signInFirst = useSignInFirst();

const expanded = shallowRef(false);
/** Replies load the first time they are shown, and are kept while hidden. */
const opened = shallowRef(false);

/** Who the viewer is answering while the reply form is open: the comment, or one of its replies by its author. */
const answering = shallowRef<{ readonly channelId?: string; readonly handle?: string }>();
const replying = useTemplateRef('replying');
/** The Reply button that opened the form, which focus goes back to once the form closes. */
const opener = shallowRef<HTMLElement | null>();
/** Replies the viewer posted since the thread opened. */
const posted = shallowRef<readonly DeepReadonly<Comment>[]>([]);
const replyCount = computed(() => (comment.replyCount ?? 0) + posted.value.length);

const toggle = (): void => {
	expanded.value = !expanded.value;
	opened.value = true;
};

/**
 * Opens the reply form, answering the comment, or `reply` when given: a reply to a reply names whose it answers. Focus
 * goes into the form, so a keyboard or screen reader user lands where they are to write.
 */
const replyTo = async (reply?: DeepReadonly<Comment>): Promise<void> => {
	if (!signInFirst()) {
		return;
	}
	opener.value = document.querySelector<HTMLElement>(':focus');
	const handle = (reply ?? comment).author?.handle;
	answering.value = {
		...(reply === undefined ? {} : { channelId: reply.authorChannelId }),
		...(handle === undefined ? {} : { handle }),
	};
	await nextTick();
	replying.value?.querySelector('textarea')?.focus();
};

/** Closes the reply form, focus going back to the Reply button that opened it. */
const close = async (): Promise<void> => {
	answering.value = undefined;
	await nextTick();
	opener.value?.focus();
};

const postReply = async (text: string): Promise<Comment> => {
	const channelId = answering.value?.channelId;
	return api.comments.createReply(
		comment.id,
		channelId === undefined ? { text } : { text, replyToChannelId: channelId },
	);
};

/** A posted reply joins the thread's replies, which open to show it. */
const onPosted = async (reply: DeepReadonly<Comment>): Promise<void> => {
	posted.value = [...posted.value, reply];
	expanded.value = true;
	opened.value = true;
	await close();
};
</script>

<template>
	<div class="comment-thread">
		<CommentItem :comment="comment" :now="now">
			<template v-if="comment.state !== 'deleted'" #actions>
				<CommentActions :comment="comment" @reply="replyTo()" />
			</template>
		</CommentItem>
		<div v-if="answering" ref="replying" class="replying indented">
			<CommentForm
				:label="answering.handle === undefined ? 'Reply' : `Reply to ${answering.handle}`"
				submit-label="Reply"
				:post="postReply"
				@posted="onPosted"
			/>
			<button type="button" class="quiet cancel" @click="close">Cancel</button>
		</div>
		<!-- A deleted comment still offers its replies: they were written, and answer something. -->
		<template v-if="replyCount > 0">
			<button
				type="button"
				class="toggle quiet indented"
				:aria-expanded="expanded"
				:aria-controls="`replies-${comment.id}`"
				@click="toggle"
			>
				{{ expanded ? 'Hide replies' : `Show ${formatReplies(replyCount)}` }}
			</button>
			<div v-show="expanded" :id="`replies-${comment.id}`" class="replies indented">
				<CommentReplies v-if="opened" :comment="comment" :now="now" :added="posted" @reply="replyTo" />
			</div>
		</template>
	</div>
</template>

<style scoped>
.comment-thread {
	display: grid;
	gap: var(--space-2);
}

.indented {
	margin-inline-start: var(--comment-indent);
}

.toggle,
.cancel {
	justify-self: start;
}

.replying {
	display: grid;
	gap: var(--space-2);
}

.replies {
	display: grid;
	gap: var(--space-3);
}
</style>
