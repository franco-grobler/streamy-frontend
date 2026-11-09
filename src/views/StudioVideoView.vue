<script setup lang="ts">
import { RouterLink } from 'vue-router';

import DeleteVideo from '@/components/DeleteVideo.vue';
import PageProblem from '@/components/PageProblem.vue';
import VideoCaptions from '@/components/VideoCaptions.vue';
import VideoDetailsForm from '@/components/VideoDetailsForm.vue';
import VideoPublishing from '@/components/VideoPublishing.vue';
import VideoThumbnails from '@/components/VideoThumbnails.vue';
import { useStudioVideo } from '@/composables/use-studio-video';
import { STATUS_LABELS, VISIBILITY_LABELS } from '@/lib/video-status';
import { RouteName } from '@/router/routes';

const { id } = defineProps<{
	/** The video to edit. */
	id: string;
}>();

const { state, reload, video, save } = useStudioVideo(() => id);
</script>

<template>
	<PageProblem v-if="state.status === 'error'" thing="video" :error="state.error" @retry="reload" />
	<section v-else class="studio-video form-page form-sections" aria-labelledby="studio-video-title">
		<RouterLink class="secondary" :to="{ name: RouteName.Studio }">Back to the studio</RouterLink>
		<h1 id="studio-video-title">Edit video</h1>
		<p v-if="video === undefined" role="status">Loading the video…</p>
		<template v-else>
			<p class="facts secondary">
				<span class="lead">{{ STATUS_LABELS[video.status] }}</span>
				<span>{{ VISIBILITY_LABELS[video.visibility] }}</span>
				<span v-if="video.ageRestricted">Age-restricted</span>
			</p>
			<RouterLink :to="{ name: RouteName.StudioVideoAnalytics, params: { id: video.id } }"
				>See its analytics</RouterLink
			>
			<VideoDetailsForm :key="video.id" :video="video" @saved="save" />
			<VideoThumbnails :video-id="video.id" />
			<VideoCaptions :video-id="video.id" />
			<VideoPublishing :key="video.id" :video="video" @saved="save" />
			<DeleteVideo :video="video" />
		</template>
	</section>
</template>
