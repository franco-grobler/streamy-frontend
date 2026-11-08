<script setup lang="ts">
import ChannelRealtime from '@/components/ChannelRealtime.vue';
import PeriodChoices from '@/components/PeriodChoices.vue';
import ReportOverview from '@/components/ReportOverview.vue';
import VideoPerformance from '@/components/VideoPerformance.vue';
import { useReportPeriod } from '@/composables/use-report-period';
import type { PeriodDays } from '@/lib/analytics-period';

const { channelId, days } = defineProps<{
	channelId: string;
	/** How far back the period's reports reach. */
	days: PeriodDays;
}>();

const period = useReportPeriod(() => days);
</script>

<template>
	<!-- The latest hours first, as they happen; then the period's reports, under the choice of period. -->
	<ChannelRealtime :channel-id="channelId" />
	<PeriodChoices :days="days" />
	<ReportOverview kind="channel" :subject-id="channelId" :period="period" />
	<VideoPerformance :channel-id="channelId" :period="period" />
</template>
