<script setup lang="ts">
import PeriodChoices from '@/components/PeriodChoices.vue';
import ReportOverview from '@/components/ReportOverview.vue';
import VideoAudience from '@/components/VideoAudience.vue';
import VideoEngagement from '@/components/VideoEngagement.vue';
import VideoRetention from '@/components/VideoRetention.vue';
import VideoTraffic from '@/components/VideoTraffic.vue';
import { useReportPeriod } from '@/composables/use-report-period';
import type { PeriodDays } from '@/lib/analytics-period';

const { videoId, days } = defineProps<{
	/** The video whose figures are shown. */
	videoId: string;
	/** How far back the reports reach. */
	days: PeriodDays;
}>();

const period = useReportPeriod(() => days);
</script>

<template>
	<PeriodChoices :days="days" />
	<ReportOverview kind="video" :subject-id="videoId" :period="period" />
	<VideoRetention :video-id="videoId" :period="period" />
	<VideoTraffic :video-id="videoId" :period="period" />
	<VideoAudience :video-id="videoId" :period="period" />
	<VideoEngagement :video-id="videoId" :period="period" />
</template>
