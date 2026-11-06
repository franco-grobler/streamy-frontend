<script setup lang="ts">
import { useApi } from '@/api/plugin';
import type { PlaylistPage } from '@/api/types';
import PagedList from '@/components/PagedList.vue';
import PlaylistVideo from '@/components/PlaylistVideo.vue';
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
			<div class="playlist-entry gutter-row">
				<span class="position secondary">{{ index + 1 }}</span>
				<!-- A deleted or private video keeps its place, so the list does not silently lose it. -->
				<p v-if="item.unavailable" class="secondary">This video is unavailable.</p>
				<PlaylistVideo v-else :video-id="item.videoId" :now="now" />
			</div>
		</template>
		<template #empty>This playlist has no videos yet.</template>
	</PagedList>
</template>

<style scoped>
.playlist-entry {
	align-items: center;
}

.position {
	font-variant-numeric: tabular-nums;
	text-align: center;
}
</style>
