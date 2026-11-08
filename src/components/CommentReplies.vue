<script setup lang="ts">
import { computed } from 'vue';

import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import CommentActions from '@/components/CommentActions.vue';
import CommentItem from '@/components/CommentItem.vue';
import PagedList from '@/components/PagedList.vue';
import { usePages } from '@/composables/use-pages';

const {
	comment,
	now,
	added = [],
} = defineProps<{
	/** The top-level comment the replies hang from. */
	comment: Comment;
	now: Date;
	/** Replies the viewer posted since the thread opened, after those loaded. */
	added?: readonly Comment[];
}>();

const emit = defineEmits<{
	/** The viewer asked to answer `reply`. */
	reply: [reply: Comment];
}>();

const api = useApi();
const pages = usePages(
	async (query) => api.comments.listReplies(comment.id, query),
	() => comment.id,
);

/**
 * The handle of everyone in the thread so far, by channel. A reply that answers another reply names who it answers,
 * when that author is in the thread; the API gives only their channel.
 */
const handles = computed(() => {
	const known = new Map<string, string>();
	for (const entry of [comment, ...pages.items.value, ...added]) {
		if (entry.author !== undefined) {
			known.set(entry.authorChannelId, entry.author.handle);
		}
	}
	return known;
});
</script>

<template>
	<PagedList :pages="pages" noun="replies" :added="added" quiet>
		<template #item="{ item }">
			<CommentItem
				:comment="item"
				:now="now"
				:replying-to="item.replyToChannelId === undefined ? undefined : handles.get(item.replyToChannelId)"
			>
				<template v-if="item.state !== 'deleted'" #actions>
					<CommentActions :comment="item" @reply="emit('reply', item)" />
				</template>
			</CommentItem>
		</template>
	</PagedList>
</template>
