<script setup lang="ts">
import { useApi } from '@/api/plugin';
import PagedList from '@/components/PagedList.vue';
import VideoCard from '@/components/VideoCard.vue';
import { usePages } from '@/composables/use-pages';
import { videoResults } from '@/lib/search-results';

const { q } = defineProps<{ q: string }>();

const api = useApi();
// Videos only, for now: channels and playlists come with pages of their own to link to.
const pages = usePages(
	async (query) => {
		const page = await api.search.search({ ...query, q, type: 'video' });
		return { items: videoResults(page.items), nextCursor: page.nextCursor };
	},
	() => q,
);
const now = new Date();
</script>

<template>
	<PagedList :pages="pages" noun="results" grid>
		<template #item="{ item }">
			<VideoCard :item="item" :now="now" />
		</template>
		<template #empty>No videos match “{{ q }}”. Check the spelling, or try fewer words.</template>
	</PagedList>
</template>
