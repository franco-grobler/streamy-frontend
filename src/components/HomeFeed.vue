<script setup lang="ts">
import { RouterLink } from 'vue-router';

import VideoCardGrid from '@/components/VideoCardGrid.vue';
import { useOwnPages } from '@/composables/use-own-pages';
import { mapPage } from '@/composables/use-pages';
import { keyedByVideo } from '@/lib/video-cards';
import { RouteName } from '@/router/routes';

const pages = useOwnPages(
	async (api, query) => mapPage(await api.feed.getHomeFeed(query), keyedByVideo),
	() => 'home',
);
</script>

<template>
	<VideoCardGrid :pages="pages" noun="videos">
		<template #empty>
			Your feed fills up as you watch and subscribe. Until then,
			<RouterLink :to="{ name: RouteName.Home, query: { feed: 'trending' } }">see what's trending</RouterLink>.
		</template>
	</VideoCardGrid>
</template>
