<script setup lang="ts">
import { shallowRef, watch } from 'vue';

import type { Comment } from '@/api/types';
import CommentThread from '@/components/CommentThread.vue';
import NewComment from '@/components/NewComment.vue';
import PagedList from '@/components/PagedList.vue';
import { useApiPages } from '@/composables/use-api-pages';
import { provideOwnComments } from '@/composables/use-own-comments';

const { videoId } = defineProps<{ videoId: string }>();

const pages = useApiPages(
	() => videoId,
	async (client, id, query) => client.comments.listComments(id, query),
);
const now = new Date();
provideOwnComments();

/** What the viewer posted on this video since it opened, newest first, above what was loaded. */
const posted = shallowRef<readonly Comment[]>([]);
watch(
	() => videoId,
	() => {
		posted.value = [];
	},
);
</script>

<template>
	<section class="video-comments" aria-labelledby="comments-title">
		<h2 id="comments-title">Comments</h2>
		<NewComment :video-id="videoId" @posted="(comment) => (posted = [comment, ...posted])" />
		<PagedList :pages="pages" noun="comments" :added="posted" added-first>
			<template #item="{ item }">
				<CommentThread :comment="item" :now="now" />
			</template>
		</PagedList>
	</section>
</template>
