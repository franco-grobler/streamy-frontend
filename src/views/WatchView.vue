<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { RouterLink } from 'vue-router';

import { ApiError } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import VideoComments from '@/components/VideoComments.vue';
import VideoDetails from '@/components/VideoDetails.vue';
import VideoPlayer from '@/components/VideoPlayer.vue';
import { useAsync } from '@/composables/use-async';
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
		<VideoPlayer :video-id="id" :poster="video.data.thumbnailUrl" />
		<VideoDetails :video="video.data" :counts="counts" />
		<VideoComments :video-id="id" />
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
</style>
