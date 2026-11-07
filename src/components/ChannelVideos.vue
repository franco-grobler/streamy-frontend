<script setup lang="ts">
import VideoCardGrid from '@/components/VideoCardGrid.vue';
import { useApiPages } from '@/composables/use-api-pages';
import { channelVideos } from '@/lib/channel-lists';

const { channelId } = defineProps<{ channelId: string }>();

const pages = useApiPages(() => channelId, channelVideos);
</script>

<template>
	<VideoCardGrid :pages="pages" noun="videos" />
</template>
