<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import NoOwnChannel from '@/components/NoOwnChannel.vue';
import PageProblem from '@/components/PageProblem.vue';
import VideoReports from '@/components/VideoReports.vue';
import { useAnalyticsVideo } from '@/composables/use-analytics-video';
import { usePageTitle } from '@/composables/use-page-title';
import { DEFAULT_PERIOD_DAYS, type PeriodDays } from '@/lib/analytics-period';
import { RouteName } from '@/router/routes';

const { id, days = DEFAULT_PERIOD_DAYS } = defineProps<{
	/** The video whose figures are shown. */
	id: string;
	/** How far back the reports reach, from the address. */
	days?: PeriodDays;
}>();

const { state, reload } = useAnalyticsVideo(() => id);
const video = computed(() =>
	state.value.status === 'ready' || state.value.status === 'not-yours' ? state.value.video : undefined,
);

// Named for its video, so several tabs, a bookmark or a screen reader landing here say whose figures these are.
usePageTitle(() => (video.value === undefined ? undefined : `${video.value.title} · Video analytics`));
</script>

<template>
	<PageProblem v-if="state.status === 'failed'" :thing="state.thing" :error="state.error" @retry="reload" />
	<section v-else class="video-analytics" aria-labelledby="video-analytics-title">
		<RouterLink class="secondary" :to="{ name: RouteName.StudioAnalytics }">Back to analytics</RouterLink>
		<h1 id="video-analytics-title">{{ video ? `Analytics: ${video.title}` : 'Video analytics' }}</h1>
		<p v-if="state.status === 'loading'" role="status">Loading the video…</p>
		<NoOwnChannel v-else-if="state.status === 'no-channel'" />
		<p v-else-if="state.status === 'not-yours'">
			This video isn't on your channel, so its figures aren't yours to see.
		</p>
		<template v-else>
			<RouterLink :to="{ name: RouteName.StudioVideo, params: { id } }">Edit this video</RouterLink>
			<VideoReports :video-id="id" :days="days" />
		</template>
	</section>
</template>

<style scoped>
.video-analytics {
	gap: var(--space-8);
}
</style>
