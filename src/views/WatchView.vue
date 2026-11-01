<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { RouterLink } from 'vue-router';

import { ApiError } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import ChannelByline from '@/components/ChannelByline.vue';
import { useAsync } from '@/composables/use-async';
import { formatAge, formatLikes, formatViews } from '@/lib/format';
import { documentTitle } from '@/router';
import { RouteName } from '@/router/routes';

const { id } = defineProps<{ id: string }>();

const HTTP_NOT_FOUND = 404;

const api = useApi();
// Both start at once, and again when the route moves to another video.
const { state: video, reload: reloadVideo } = useAsync(
	async () => api.video.getVideo(id),
	() => id,
);
const { state: stats, reload: reloadStats } = useAsync(
	async () => api.engagement.getVideoStats(id),
	() => id,
);
const now = new Date();

// The counters are extra: without them the page still shows the video, and leaves the numbers out.
const counts = computed(() => (stats.value.status === 'ready' ? stats.value.data : undefined));

// A private video is reported as absent, not forbidden, so the API does not confirm that it exists.
const missing = computed(
	() =>
		video.value.status === 'error' &&
		video.value.error instanceof ApiError &&
		video.value.error.status === HTTP_NOT_FOUND,
);

watchEffect(() => {
	if (video.value.status === 'ready') {
		document.title = documentTitle(video.value.data.title);
	}
});

const retry = (): void => {
	void reloadVideo();
	void reloadStats();
};
</script>

<template>
	<article v-if="video.status === 'ready'" class="watch" aria-labelledby="watch-title">
		<div class="stage">
			<img v-if="video.data.thumbnailUrl" class="poster" :src="video.data.thumbnailUrl" alt="" />
		</div>
		<h1 id="watch-title" class="title">{{ video.data.title }}</h1>
		<ChannelByline :channel-id="video.data.channelId" />
		<section class="about well" aria-label="About this video">
			<p class="meta facts">
				<span v-if="counts">{{ formatViews(counts.views) }}</span>
				<time v-if="video.data.publishedAt" :datetime="video.data.publishedAt">
					{{ formatAge(video.data.publishedAt, now) }}
				</time>
				<span v-if="counts">{{ formatLikes(counts.likes) }}</span>
			</p>
			<p v-if="video.data.description" class="description">{{ video.data.description }}</p>
		</section>
	</article>
	<p v-else-if="video.status === 'loading'" role="status">Loading the video…</p>
	<section v-else-if="missing" class="notice" aria-labelledby="missing-title">
		<h1 id="missing-title">This video isn't available</h1>
		<p>It may have been removed, or it's private.</p>
		<RouterLink :to="{ name: RouteName.Home }">Go to the home page</RouterLink>
	</section>
	<div v-else class="notice" role="alert">
		<h1>The video could not be loaded</h1>
		<p>Check your connection and try again.</p>
		<button type="button" @click="retry">Try again</button>
	</div>
</template>

<style scoped>
.watch {
	display: grid;
	gap: var(--space-4);
	max-inline-size: var(--watch-max-inline);
	margin-inline: auto;
}

/* Where the player goes. On a short screen it stops growing, and the poster sits letterboxed inside it. */
.stage {
	overflow: hidden;
	aspect-ratio: var(--ratio-video);
	max-block-size: var(--stage-max-block);
	border-radius: var(--radius-media);
	background-color: var(--color-stage);
}

.poster {
	inline-size: 100%;
	block-size: 100%;
	object-fit: contain;
}

/* Video titles run long: a step below the page heading size. */
.title {
	font-size: var(--text-2xl);
}

.about {
	gap: var(--space-2);
	padding: var(--space-4);
}

.meta {
	font-weight: var(--weight-semibold);
}

/* Uploaders break their descriptions into lines and paragraphs; those breaks are kept. */
.description {
	white-space: pre-line;
}
</style>
