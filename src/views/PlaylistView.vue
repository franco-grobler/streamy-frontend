<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { useApi } from '@/api/plugin';
import ChannelByline from '@/components/ChannelByline.vue';
import PageProblem from '@/components/PageProblem.vue';
import PlaylistItems from '@/components/PlaylistItems.vue';
import { useAsync } from '@/composables/use-async';
import { usePageTitle } from '@/composables/use-page-title';
import { useViewerOwns } from '@/composables/use-viewer-owns';
import { formatVideos } from '@/lib/format';

const { id } = defineProps<{ id: string }>();

const api = useApi();
// The playlist comes with its first page of items, in one request.
const { state, reload } = useAsync(
	async () => api.playlists.getPlaylist(id),
	() => id,
);
const loaded = computed(() => (state.value.status === 'ready' ? state.value.data.playlist : undefined));
usePageTitle(() => loaded.value?.title);
const owned = useViewerOwns(() => loaded.value?.ownerId);
// Liked videos follow what the viewer likes, so that list cannot be changed by hand.
const editable = computed(() => owned.value && loaded.value?.kind !== 'liked');
// Videos taken out here since the playlist loaded, so its count stays true without loading it again.
const removed = ref(0);
watch(state, () => {
	removed.value = 0;
});
</script>

<template>
	<article v-if="state.status === 'ready'" class="playlist" aria-labelledby="playlist-title">
		<header class="about">
			<h1 id="playlist-title" class="long-title">{{ state.data.playlist.title }}</h1>
			<ChannelByline v-if="state.data.playlist.channelId" :channel-id="state.data.playlist.channelId" />
			<p class="facts secondary">
				<span>{{ formatVideos(state.data.playlist.itemCount - removed) }}</span>
				<span v-if="state.data.playlist.visibility === 'unlisted'">Unlisted</span>
				<span v-else-if="state.data.playlist.visibility === 'private'">Private</span>
			</p>
			<p v-if="state.data.playlist.description" class="as-typed">{{ state.data.playlist.description }}</p>
		</header>
		<PlaylistItems :playlist-id="id" :first-page="state.data.items" :editable="editable" @removed="removed += 1" />
	</article>
	<p v-else-if="state.status === 'loading'" role="status">Loading the playlist…</p>
	<PageProblem v-else thing="playlist" :error="state.error" @retry="reload" />
</template>

<style scoped>
/* A list of rows reads best narrower than the watch page's player. */
.playlist {
	display: grid;
	gap: var(--space-6);
	max-inline-size: var(--list-max-inline);
}

.about {
	display: grid;
	gap: var(--space-3);
}
</style>
