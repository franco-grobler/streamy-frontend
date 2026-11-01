<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import type { FeedItem } from '@/api/types';
import { formatAge, formatDuration, formatViews } from '@/lib/format';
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
		<div class="frame well">
			<img v-if="item.thumbnailUrl" class="thumbnail" :src="item.thumbnailUrl" alt="" loading="lazy" />
			<span v-if="item.durationSeconds !== undefined" class="duration">
				{{ formatDuration(item.durationSeconds) }}
			</span>
		</div>
		<div class="details">
			<img v-if="item.channelAvatarUrl" class="avatar" :src="item.channelAvatarUrl" alt="" loading="lazy" />
			<div class="text">
				<h2 class="title">
					<RouterLink class="card-link" :to="{ name: RouteName.Watch, params: { id: item.videoId } }">
						{{ item.title }}
					</RouterLink>
				</h2>
				<p v-if="item.channelTitle" class="channel secondary">{{ item.channelTitle }}</p>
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

.frame {
	position: relative;
	overflow: hidden;
	aspect-ratio: var(--ratio-video);
}

.thumbnail {
	inline-size: 100%;
	block-size: 100%;
	object-fit: cover;
}

.duration {
	position: absolute;
	inset-block-end: var(--space-2);
	inset-inline-end: var(--space-2);
	padding-inline: var(--space-1);
	border-radius: var(--radius-control);
	background-color: var(--color-scrim);
	color: var(--color-on-scrim);
	font-size: var(--text-sm);
	font-weight: var(--weight-semibold);
	font-variant-numeric: tabular-nums;
}

.details {
	display: flex;
	gap: var(--space-3);
}

.avatar {
	flex: none;
	inline-size: var(--space-8);
	block-size: var(--space-8);
	border-radius: var(--radius-pill);
}

.text {
	display: grid;
	gap: var(--space-1);
	min-inline-size: 0;
}

/* A card title is a heading for structure but body text to read: it takes the body's type, not the display's. */
.title {
	display: -webkit-box;
	overflow: hidden;
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 2;
	line-clamp: 2;
	font: inherit;
	font-weight: var(--weight-semibold);
	letter-spacing: inherit;
	line-height: var(--leading-tight);
}
</style>
