<script setup lang="ts">
import { useApi } from '@/api/plugin';
import PageProblem from '@/components/PageProblem.vue';
import PlaylistItems from '@/components/PlaylistItems.vue';
import { useAsync } from '@/composables/use-async';
import { useSession } from '@/session/plugin';

const { list } = defineProps<{
	/** Which of the viewer's own lists: the videos they liked, or saved to watch later. */
	list: 'liked' | 'watch-later';
}>();

const LISTS = {
	liked: { title: 'Liked videos', empty: 'Videos you like appear here.' },
	'watch-later': { title: 'Watch later', empty: 'Videos you save to watch later appear here.' },
} as const;

const api = useApi();
const session = useSession();
// Each list is a playlist of the viewer's, and comes with its first page; it is asked for once a kept session is back.
const { state, reload } = useAsync(
	async () => {
		await session.ready;
		return list === 'liked' ? api.playlists.getLikedVideos() : api.playlists.getWatchLater();
	},
	() => list,
);
</script>

<template>
	<PageProblem v-if="state.status === 'error'" thing="list" :error="state.error" @retry="reload" />
	<section v-else class="saved-videos" aria-labelledby="saved-title">
		<h1 id="saved-title">{{ LISTS[list].title }}</h1>
		<!--
			Watch later is edited like any of the viewer's playlists: the API's item paths take it as they take theirs. They
			refuse only Liked videos, which follow what the viewer likes: a video leaves that list by being unliked.
		-->
		<PlaylistItems
			v-if="state.status === 'ready'"
			:playlist-id="state.data.playlist.id"
			:first-page="state.data.items"
			:editable="list === 'watch-later'"
			:unlikable="list === 'liked'"
		>
			<template #empty>{{ LISTS[list].empty }}</template>
		</PlaylistItems>
		<p v-else role="status">Loading your videos…</p>
	</section>
</template>
