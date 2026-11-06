<script setup lang="ts">
import { useApi } from '@/api/plugin';
import type { PlaylistPage } from '@/api/types';
import PagedList from '@/components/PagedList.vue';
import PlaylistEntry from '@/components/PlaylistEntry.vue';
import { usePages } from '@/composables/use-pages';

const { playlistId, firstPage } = defineProps<{
	playlistId: string;
	/** The first page, which came with the playlist itself. */
	firstPage: PlaylistPage;
}>();

const api = useApi();
const pages = usePages(
	async (query) => (query.cursor === undefined ? firstPage : api.playlists.listPlaylistItems(playlistId, query)),
	() => playlistId,
);
const now = new Date();
</script>

<template>
	<PagedList :pages="pages" noun="videos">
		<template #item="{ item, index }">
			<PlaylistEntry :item="item" :position="index + 1" :playlist-id="playlistId" :now="now" />
		</template>
		<template #empty>This playlist has no videos yet.</template>
	</PagedList>
</template>
