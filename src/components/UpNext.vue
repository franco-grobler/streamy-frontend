<script setup lang="ts">
import PagedList from '@/components/PagedList.vue';
import VideoCard from '@/components/VideoCard.vue';
import { useVideoPages } from '@/composables/use-video-pages';
import { relatedVideos } from '@/lib/feed-items';

const { videoId } = defineProps<{ videoId: string }>();

const pages = useVideoPages(() => videoId, relatedVideos);
const now = new Date();
</script>

<template>
	<aside class="up-next" aria-labelledby="up-next-title">
		<h2 id="up-next-title" class="title">Up next</h2>
		<PagedList :pages="pages" noun="videos" quiet>
			<template #item="{ item }">
				<VideoCard :item="item" :now="now" />
			</template>
			<template #empty>Nothing to suggest for this video yet.</template>
		</PagedList>
	</aside>
</template>

<style scoped>
/* Beside the video while the video keeps most of the width; below its comments once it cannot. */
.up-next {
	display: grid;
	flex: 1 1 var(--up-next-inline);
	align-content: start;
	gap: var(--space-4);
}

.title {
	font-size: var(--text-xl);
}
</style>
