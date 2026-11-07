<script setup lang="ts">
import { RouterLink } from 'vue-router';

import ChannelName from '@/components/ChannelName.vue';
import VideoThumbnail from '@/components/VideoThumbnail.vue';
import { formatVideos } from '@/lib/format';
import { RouteName } from '@/router/routes';

const { id, title, thumbnailUrl, channelId, channelTitle, itemCount } = defineProps<{
	id: string;
	title: string;
	thumbnailUrl?: string | undefined;
	channelId?: string | undefined;
	channelTitle?: string | undefined;
	itemCount?: number | undefined;
}>();
</script>

<template>
	<article class="playlist-card card linked-card">
		<VideoThumbnail :url="thumbnailUrl" :caption="itemCount === undefined ? undefined : formatVideos(itemCount)" />
		<div class="card-text">
			<h2 class="card-title">
				<RouterLink class="card-link plain-link" :to="{ name: RouteName.Playlist, params: { id } }">
					{{ title }}
				</RouterLink>
			</h2>
			<p class="secondary">
				Playlist<template v-if="channelTitle">
					by <ChannelName :channel-id="channelId" :title="channelTitle" />
				</template>
			</p>
		</div>
	</article>
</template>
