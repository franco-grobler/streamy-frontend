<script setup lang="ts">
import PagedList from '@/components/PagedList.vue';
import PlaylistCard from '@/components/PlaylistCard.vue';
import { useApiPages } from '@/composables/use-api-pages';
import { channelPlaylists } from '@/lib/channel-lists';

const { channelId } = defineProps<{ channelId: string }>();

const pages = useApiPages(() => channelId, channelPlaylists);
</script>

<template>
	<!-- The channel's public playlists: on its own page, so a card need not say whose they are. -->
	<PagedList :pages="pages" noun="playlists" grid>
		<template #item="{ item }">
			<PlaylistCard :id="item.id" :title="item.title" :thumbnail-url="item.thumbnailUrl" :item-count="item.itemCount" />
		</template>
		<template #empty>This channel has no public playlists yet.</template>
	</PagedList>
</template>
