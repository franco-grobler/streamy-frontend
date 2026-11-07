<script setup lang="ts">
import PagedList from '@/components/PagedList.vue';
import VideoCard from '@/components/VideoCard.vue';
import { useApiPages } from '@/composables/use-api-pages';
import { channelVideos } from '@/lib/channel-lists';

const { channelId } = defineProps<{ channelId: string }>();

const pages = useApiPages(() => channelId, channelVideos);
const now = new Date();
</script>

<template>
	<PagedList :pages="pages" noun="videos" grid>
		<template #item="{ item }">
			<VideoCard :item="item" :now="now" />
		</template>
	</PagedList>
</template>
