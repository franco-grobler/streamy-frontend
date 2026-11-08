<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import type { Video } from '@/api/types';
import VideoThumbnail from '@/components/VideoThumbnail.vue';
import { useTranscodeJob } from '@/composables/use-transcode-job';
import { formatAge, formatDateTime } from '@/lib/format';
import { pendingUpload } from '@/lib/pending-uploads';
import { isProcessing, jobLabel, STATUS_LABELS, VISIBILITY_LABELS } from '@/lib/video-status';
import { RouteName } from '@/router/routes';

const { video, now } = defineProps<{
	/** One of the creator's videos, in any state. */
	video: Video;
	/** The moment ages are told from, shared by every row so they agree. */
	now: Date;
}>();

// A video being processed is asked after until its job settles: it says how far encoding has got.
const { job, waiting } = useTranscodeJob(video.id, isProcessing(video.status));
const status = computed(() => {
	if (job.value !== undefined) {
		return jobLabel(job.value);
	}
	// No job has been found for it: it is waiting to be processed, as far as anyone can tell.
	return waiting.value ? STATUS_LABELS.uploaded : STATUS_LABELS[video.status];
});

// An upload this device started, and that stopped before it was done, can be carried on from here.
const resumable = video.status === 'uploading' && pendingUpload(video.id) !== undefined;

const when = computed(() => {
	if (video.status === 'published' && video.publishedAt !== undefined) {
		return `Published ${formatAge(video.publishedAt, now)}`;
	}
	return video.scheduledAt === undefined
		? `Created ${formatAge(video.createdAt, now)}`
		: `Scheduled for ${formatDateTime(video.scheduledAt)}`;
});
</script>

<template>
	<article class="studio-video media-row">
		<VideoThumbnail :url="video.thumbnailUrl" :duration-seconds="video.durationSeconds" />
		<div class="text">
			<h3 class="card-title">
				<RouterLink :to="{ name: RouteName.StudioVideo, params: { id: video.id } }">{{ video.title }}</RouterLink>
			</h3>
			<p class="facts secondary">
				<span class="status lead">{{ status }}</span>
				<span>{{ VISIBILITY_LABELS[video.visibility] }}</span>
				<span>{{ when }}</span>
			</p>
			<RouterLink v-if="resumable" :to="{ name: RouteName.StudioUpload, query: { resume: video.id } }">
				Carry on uploading
			</RouterLink>
		</div>
	</article>
</template>

<style scoped>
.text {
	display: grid;
	gap: var(--space-1);
}
</style>
