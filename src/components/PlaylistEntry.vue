<script setup lang="ts">
import type { PlaylistItem } from '@/api/types';
import PlaylistVideo from '@/components/PlaylistVideo.vue';
import type { DeepReadonly } from '@/lib/deep-readonly';

const { item, position, playlistId, now } = defineProps<{
	item: DeepReadonly<PlaylistItem>;
	/** Where the item is in the playlist, from 1. */
	position: number;
	/** The playlist, which the video is then watched within. */
	playlistId: string;
	now: Date;
}>();
</script>

<template>
	<div class="playlist-entry gutter-row">
		<span class="position secondary">{{ position }}</span>
		<!-- A deleted or private video keeps its place, so the list does not silently lose it. -->
		<p v-if="item.unavailable" class="secondary">This video is unavailable.</p>
		<PlaylistVideo v-else :video-id="item.videoId" :playlist-id="playlistId" :now="now" />
	</div>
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
