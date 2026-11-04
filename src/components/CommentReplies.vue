<script setup lang="ts">
import { computed } from 'vue';

import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import CommentItem from '@/components/CommentItem.vue';
import PagedList from '@/components/PagedList.vue';
import { usePages } from '@/composables/use-pages';

const { comment, now } = defineProps<{
	/** The top-level comment the replies hang from. */
	comment: Comment;
	now: Date;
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
	for (const entry of [comment, ...pages.items.value]) {
		if (entry.author !== undefined) {
			known.set(entry.authorChannelId, entry.author.handle);
		}
	}
	return known;
});
</script>

<template>
	<PagedList :pages="pages" noun="replies" quiet>
		<template #item="{ item }">
			<CommentItem
				:comment="item"
				:now="now"
				:replying-to="item.replyToChannelId === undefined ? undefined : handles.get(item.replyToChannelId)"
			/>
		</template>
	</PagedList>
</template>
