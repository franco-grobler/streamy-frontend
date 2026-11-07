<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import type { FeedItem } from '@/api/types';
import ChannelName from '@/components/ChannelName.vue';
import VideoThumbnail from '@/components/VideoThumbnail.vue';
import { formatAge, formatViews } from '@/lib/format';
import { RouteName } from '@/router/routes';

const { item, now } = defineProps<{
	item: FeedItem;
	/** The moment ages are told from, shared by every card on the page so they agree. */
	now: Date;
}>();

const meta = computed(() =>
	[
		item.views === undefined ? undefined : formatViews(item.views),
		item.publishedAt === undefined ? undefined : formatAge(item.publishedAt, now),
	].filter((part) => part !== undefined),
);
</script>

<template>
	<article class="video-card linked-card">
		<VideoThumbnail :url="item.thumbnailUrl" :duration-seconds="item.durationSeconds" />
		<div class="details">
			<img v-if="item.channelAvatarUrl" class="avatar" :src="item.channelAvatarUrl" alt="" loading="lazy" />
			<div class="text">
				<h2 class="card-title">
					<RouterLink class="card-link plain-link" :to="{ name: RouteName.Watch, params: { id: item.videoId } }">
						{{ item.title }}
					</RouterLink>
				</h2>
				<p v-if="item.channelTitle" class="channel secondary">
					<ChannelName :channel-id="item.channelId" :title="item.channelTitle" />
				</p>
				<p v-if="meta.length > 0" class="meta facts secondary">
					<span v-for="part in meta" :key="part">{{ part }}</span>
				</p>
			</div>
		</div>
	</article>
</template>

<style scoped>
.video-card {
	display: grid;
	gap: var(--space-3);
	border-radius: var(--radius-media);
}

.details {
	display: flex;
	gap: var(--space-3);
}

.text {
	display: grid;
	gap: var(--space-1);
	min-inline-size: 0;
}
</style>
