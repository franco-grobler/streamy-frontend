<script setup lang="ts">
import type { Video, VideoStats } from '@/api/types';
import ChannelByline from '@/components/ChannelByline.vue';
import SaveVideo from '@/components/SaveVideo.vue';
import VideoRating from '@/components/VideoRating.vue';
import { formatAge, formatViews } from '@/lib/format';

const { video, counts } = defineProps<{
	video: Video;
	/** The video's counters: extra, so absent when they could not be loaded, and the numbers are left out. */
	counts?: VideoStats | undefined;
}>();

const now = new Date();
</script>

<template>
	<h1 id="watch-title" class="long-title">{{ video.title }}</h1>
	<div class="byline-row cluster">
		<ChannelByline :channel-id="video.channelId" />
		<!-- What a viewer can do with the video: rate it (its likes are counted on the button) and save it. -->
		<div class="actions cluster">
			<VideoRating v-if="counts" :video-id="video.id" :stats="counts" />
			<SaveVideo :video-id="video.id" />
		</div>
	</div>
	<section class="about well" aria-label="About this video">
		<p class="meta facts">
			<span v-if="counts">{{ formatViews(counts.views) }}</span>
			<time v-if="video.publishedAt" :datetime="video.publishedAt">{{ formatAge(video.publishedAt, now) }}</time>
		</p>
		<p v-if="video.description" class="description as-typed">{{ video.description }}</p>
	</section>
</template>

<style scoped>
.byline-row {
	justify-content: space-between;
	gap: var(--space-4);
}

.actions {
	gap: var(--space-2);
}

.about {
	gap: var(--space-2);
	padding: var(--space-4);
}

.meta {
	font-weight: var(--weight-semibold);
}
</style>
