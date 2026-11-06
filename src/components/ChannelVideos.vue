<script setup lang="ts">
import { useApi } from '@/api/plugin';
import PagedList from '@/components/PagedList.vue';
import VideoCard from '@/components/VideoCard.vue';
import { mapPage, usePages } from '@/composables/use-pages';
import { videoCards } from '@/lib/video-cards';

const { channelId } = defineProps<{ channelId: string }>();

const api = useApi();
/*
 * A video's own record carries no counters, so these cards show no views: asking for each video's would cost a request
 * per card.
 */
const pages = usePages(
	async (query) => mapPage(await api.video.listVideos({ ...query, channelId, status: 'published' }), videoCards),
	() => channelId,
);
const now = new Date();
</script>

<template>
	<section class="channel-videos" aria-labelledby="channel-videos-title">
		<h2 id="channel-videos-title">Videos</h2>
		<PagedList :pages="pages" noun="videos" grid>
			<template #item="{ item }">
				<VideoCard :item="item" :now="now" />
			</template>
		</PagedList>
	</section>
</template>

<style scoped>
.channel-videos {
	gap: var(--space-6);
}
</style>
