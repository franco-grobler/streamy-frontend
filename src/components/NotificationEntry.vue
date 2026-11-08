<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import type { InboxEntry } from '@/api/types';
import VideoThumbnail from '@/components/VideoThumbnail.vue';
import { formatAge } from '@/lib/format';
import { notificationKind, notificationTarget } from '@/lib/notifications';

const { entry, read, now } = defineProps<{
	entry: InboxEntry;
	/** Whether it has been read, here or anywhere else. */
	read: boolean;
	now: Date;
}>();

const emit = defineEmits<{
	/** The viewer read it: followed it, or marked it read. */
	read: [];
	dismiss: [];
}>();

const kind = computed(() => notificationKind(entry.kind));
const target = computed(() => notificationTarget(entry));
</script>

<template>
	<article class="notification-entry media-row" :class="{ unread: !read }">
		<VideoThumbnail v-if="entry.thumbnailUrl" :url="entry.thumbnailUrl" />
		<div class="card-text">
			<p class="facts secondary">
				<span v-if="!read" class="new">New</span>
				<span>{{ kind }}</span>
				<time :datetime="entry.createdAt">{{ formatAge(entry.createdAt, now) }}</time>
			</p>
			<RouterLink v-if="target" class="card-title plain-link" :to="target" @click="emit('read')">
				{{ entry.title ?? kind }}
			</RouterLink>
			<p v-else class="card-title">{{ entry.title ?? kind }}</p>
			<p v-if="entry.body" class="secondary">{{ entry.body }}</p>
			<p class="cluster actions">
				<button v-if="!read" type="button" class="quiet" @click="emit('read')">Mark as read</button>
				<button type="button" class="quiet" @click="emit('dismiss')">Dismiss</button>
			</p>
		</div>
	</article>
</template>

<style scoped>
/* A smaller thumbnail than a video row's: the inbox is narrow. Entries without one keep its column, so text lines up. */
.notification-entry {
	--row-thumbnail-inline: var(--notification-thumbnail-inline);
}

.card-text {
	grid-column: 2;
}

/* Unread at a glance, in words as well as in colour: the badge counts these. */
.new {
	color: var(--color-accent);
	font-weight: var(--weight-semibold);
}

.actions {
	column-gap: var(--space-4);
}
</style>
