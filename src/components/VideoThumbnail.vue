<script setup lang="ts">
import { formatDuration } from '@/lib/format';

const { url, durationSeconds, caption } = defineProps<{
	url?: string | undefined;
	durationSeconds?: number | undefined;
	/** Text for the corner in place of a length, such as a playlist's video count. */
	caption?: string | undefined;
}>();
</script>

<template>
	<!-- The frame keeps the video's shape whether or not there is a thumbnail to fill it. -->
	<div class="video-thumbnail well">
		<img v-if="url" class="image" :src="url" alt="" loading="lazy" />
		<span v-if="caption" class="duration scrim tag">{{ caption }}</span>
		<span v-else-if="durationSeconds !== undefined" class="duration scrim tag">{{
			formatDuration(durationSeconds)
		}}</span>
	</div>
</template>

<style scoped>
.video-thumbnail {
	position: relative;
	overflow: hidden;
	aspect-ratio: var(--ratio-video);
}

.image {
	inline-size: 100%;
	block-size: 100%;
	object-fit: cover;
}

.duration {
	position: absolute;
	inset-block-end: var(--space-2);
	inset-inline-end: var(--space-2);
	border-radius: var(--radius-control);
	font-variant-numeric: tabular-nums;
}
</style>
