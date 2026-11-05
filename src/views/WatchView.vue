<script setup lang="ts">
import { computed, watchEffect } from 'vue';

import { ApiError } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import UpNext from '@/components/UpNext.vue';
import VideoComments from '@/components/VideoComments.vue';
import VideoDetails from '@/components/VideoDetails.vue';
import VideoPlayer from '@/components/VideoPlayer.vue';
import VideoUnavailable from '@/components/VideoUnavailable.vue';
import { useAsync } from '@/composables/use-async';
import { documentTitle } from '@/router';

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
	<div v-if="video.status === 'ready'" class="watch-layout">
		<article class="watch" aria-labelledby="watch-title">
			<VideoPlayer :video-id="id" :poster="video.data.thumbnailUrl" />
			<VideoDetails :video="video.data" :counts="counts" />
			<VideoComments :video-id="id" />
		</article>
		<UpNext :video-id="id" />
	</div>
	<p v-else-if="video.status === 'loading'" role="status">Loading the video…</p>
	<VideoUnavailable v-else :missing="missing" @retry="retry" />
</template>

<style scoped>
/* The video and its up-next column, side by side while the video keeps most of the width, one above the other after. */
.watch-layout {
	display: flex;
	flex-wrap: wrap;
	gap: var(--space-8);
}

.watch {
	display: grid;
	flex: 999 1 0;
	align-content: start;
	gap: var(--space-4);
	min-inline-size: var(--watch-main-min);
}
</style>
