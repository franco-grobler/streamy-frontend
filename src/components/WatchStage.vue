<script setup lang="ts">
import PlaylistPanel from '@/components/PlaylistPanel.vue';
import VideoPlayer from '@/components/VideoPlayer.vue';
import { usePlaylistPlayback } from '@/composables/use-playlist-playback';

const { videoId, poster, list } = defineProps<{
	videoId: string;
	poster?: string | undefined;
	/** The playlist the video is watched within, played through from it. */
	list?: string | undefined;
}>();

defineSlots<{ default: () => unknown }>();

const { whole, place, playNext } = usePlaylistPlayback(
	() => list,
	() => videoId,
);
</script>

<template>
	<!--
		The top of the watch page: the player, what the page puts under it (the video's title and details, which say what is
		playing), then the playlist being played through. Within a playlist the video starts by itself: the viewer chose to
		play through it.
	-->
	<VideoPlayer :video-id="videoId" :poster="poster" :autoplay="list !== undefined" @ended="playNext" />
	<slot />
	<PlaylistPanel v-if="whole && place" :playlist="whole.playlist" :items="whole.items" :place="place" />
</template>
