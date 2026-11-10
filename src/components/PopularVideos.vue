<script setup lang="ts">
import { useApi } from '@/api/plugin';
import VideoCardGrid from '@/components/VideoCardGrid.vue';
import { mapPage, usePages } from '@/composables/use-pages';
import { keyedByVideo } from '@/lib/video-cards';

// Without a token, the home feed is what is popular rather than anyone's own.
const api = useApi();
const pages = usePages(
	async (query) => mapPage(await api.feed.getHomeFeed(query), keyedByVideo),
	() => 'popular',
);
</script>

<template>
	<VideoCardGrid :pages="pages" noun="videos">
		<template #empty>Nothing has been published yet. Check back soon.</template>
	</VideoCardGrid>
</template>
