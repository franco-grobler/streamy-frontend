<script setup lang="ts">
import CommentThread from '@/components/CommentThread.vue';
import PagedList from '@/components/PagedList.vue';
import { useApiPages } from '@/composables/use-api-pages';

const { videoId } = defineProps<{ videoId: string }>();

const pages = useApiPages(
	() => videoId,
	async (api, id, query) => api.comments.listComments(id, query),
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
