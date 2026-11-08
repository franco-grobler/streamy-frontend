<script setup lang="ts">
import PagedList from '@/components/PagedList.vue';
import SavedVideo from '@/components/SavedVideo.vue';
import { useOwnPages } from '@/composables/use-own-pages';
import { mapPage } from '@/composables/use-pages';

const { list } = defineProps<{
	/** Which of the viewer's own lists: the videos they liked, or saved to watch later. */
	list: 'liked' | 'watch-later';
}>();

const LISTS = {
	liked: { title: 'Liked videos', empty: 'Videos you like appear here.' },
	'watch-later': { title: 'Watch later', empty: 'Videos you save to watch later appear here.' },
} as const;

// Each page comes with its playlist, whose id each item carries, so its video is watched within the list.
const pages = useOwnPages(
	async (api, query) => {
		const { playlist, items } =
			list === 'liked' ? await api.playlists.getLikedVideos(query) : await api.playlists.getWatchLater(query);
		return mapPage(items, (entries) => entries.map((entry) => ({ ...entry, playlistId: playlist.id })));
	},
	() => list,
);
const now = new Date();
</script>

<template>
	<section class="saved-videos" aria-labelledby="saved-title">
		<h1 id="saved-title">{{ LISTS[list].title }}</h1>
		<PagedList :pages="pages" noun="videos">
			<template #item="{ item, index }">
				<SavedVideo :item="item" :position="index + 1" :playlist-id="item.playlistId" :list="list" :now="now" />
			</template>
			<template #empty>{{ LISTS[list].empty }}</template>
		</PagedList>
	</section>
</template>
