<script setup lang="ts">
import { computed } from 'vue';

import { useApi } from '@/api/plugin';
import ChannelCard from '@/components/ChannelCard.vue';
import PagedList from '@/components/PagedList.vue';
import PlaylistCard from '@/components/PlaylistCard.vue';
import VideoCard from '@/components/VideoCard.vue';
import { mapPage, usePages } from '@/composables/use-pages';
import { searchItems, type SearchType } from '@/lib/search-items';

const { q, type } = defineProps<{
	q: string;
	/** Only results of this kind; every kind when absent. */
	type?: SearchType | undefined;
}>();

const NOTHING: Record<SearchType, string> = {
	video: 'No videos match',
	channel: 'No channels match',
	playlist: 'No playlists match',
};

const api = useApi();
const pages = usePages(
	async (query) =>
		mapPage(await api.search.search({ ...query, q, ...(type === undefined ? {} : { type }) }), searchItems),
	() => `${q} ${type ?? ''}`,
);
const nothing = computed(() => (type === undefined ? 'Nothing matches' : NOTHING[type]));
const now = new Date();
</script>

<template>
	<PagedList :pages="pages" noun="results" grid>
		<template #item="{ item }">
			<VideoCard v-if="item.type === 'video'" :item="item.video" :now="now" />
			<ChannelCard
				v-else-if="item.type === 'channel'"
				:id="item.channel.id"
				:handle="item.channel.handle"
				:title="item.channel.title"
				:avatar-url="item.channel.avatarUrl"
				:subscribers="item.channel.subscribers"
			/>
			<PlaylistCard
				v-else
				:id="item.playlist.id"
				:title="item.playlist.title"
				:thumbnail-url="item.playlist.thumbnailUrl"
				:channel-id="item.playlist.channelId"
				:channel-title="item.playlist.channelTitle"
				:item-count="item.playlist.itemCount"
			/>
		</template>
		<template #empty>{{ nothing }} “{{ q }}”. Check the spelling, or try fewer words.</template>
	</PagedList>
</template>
