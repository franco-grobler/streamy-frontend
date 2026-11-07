<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { useApi } from '@/api/plugin';
import VideoCardGrid from '@/components/VideoCardGrid.vue';
import { mapPage, usePages } from '@/composables/use-pages';
import { keyedByVideo } from '@/lib/video-cards';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

const api = useApi();
const session = useSession();
// Asked for once a kept session is restored, so the request carries the viewer's token.
const pages = usePages(
	async (query) => {
		await session.ready;
		return mapPage(await api.feed.getHomeFeed(query), keyedByVideo);
	},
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
