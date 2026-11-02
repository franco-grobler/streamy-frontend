<script setup lang="ts">
import { useApi } from '@/api/plugin';
import CommentThread from '@/components/CommentThread.vue';
import PagedList from '@/components/PagedList.vue';
import { usePages } from '@/composables/use-pages';

const { videoId } = defineProps<{ videoId: string }>();

const api = useApi();
const pages = usePages(
	async (query) => api.comments.listComments(videoId, query),
	() => videoId,
);
const now = new Date();
</script>

<template>
	<section class="video-comments" aria-labelledby="comments-title">
		<h2 id="comments-title">Comments</h2>
		<PagedList :pages="pages" noun="comments">
			<template #item="{ item }">
				<CommentThread :comment="item" :now="now" />
			</template>
		</PagedList>
	</section>
</template>
