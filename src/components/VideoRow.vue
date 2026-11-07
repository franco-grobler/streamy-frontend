<script setup lang="ts">
import { RouterLink } from 'vue-router';

import ChannelName from '@/components/ChannelName.vue';
import VideoThumbnail from '@/components/VideoThumbnail.vue';
import { formatAge } from '@/lib/format';
import { watchLocation } from '@/router/locations';

// Taken field by field, so a video's own record, a feed item or a search result can each be shown without converting.
const { videoId, playlistId, title, thumbnailUrl, durationSeconds, channel, publishedAt, now } = defineProps<{
	videoId: string;
	/** The playlist the video is watched within, if any. */
	playlistId?: string | undefined;
	title: string;
	thumbnailUrl?: string | undefined;
	durationSeconds?: number | undefined;
	/** The channel the video is on, by name; with its id, the name links to the channel's page. */
	channel?: { readonly id?: string | undefined; readonly title: string } | undefined;
	publishedAt?: string | undefined;
	/** The moment ages are told from, shared by every row so they agree. */
	now: Date;
}>();
</script>

<template>
	<!-- A video in a list: its thumbnail beside its title, rather than above it as on a card. -->
	<article class="video-row linked-card">
		<VideoThumbnail :url="thumbnailUrl" :duration-seconds="durationSeconds" />
		<div class="text">
			<h3 class="card-title">
				<RouterLink class="card-link plain-link" :to="watchLocation(videoId, playlistId)">
					{{ title }}
				</RouterLink>
			</h3>
			<p v-if="channel" class="secondary">
				<ChannelName :channel-id="channel.id" :title="channel.title" />
			</p>
			<p v-if="publishedAt" class="secondary">
				<time :datetime="publishedAt">{{ formatAge(publishedAt, now) }}</time>
			</p>
		</div>
	</article>
</template>

<style scoped>
.video-row {
	display: grid;
	grid-template-columns: var(--row-thumbnail-inline) minmax(0, 1fr);
	gap: var(--space-3);
	align-items: start;
	border-radius: var(--radius-media);
}

.text {
	display: grid;
	gap: var(--space-1);
}
</style>
