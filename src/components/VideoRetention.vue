<script setup lang="ts">
import { useApi } from '@/api/plugin';
import LineChart from '@/components/LineChart.vue';
import ReportSection from '@/components/ReportSection.vue';
import type { ReportLoader, VideoReportProps } from '@/lib/analytics-period';
import { formatDuration, formatPercent } from '@/lib/format';

const { videoId, period } = defineProps<VideoReportProps>();

const api = useApi();
const load: ReportLoader<'getVideoRetention'> = async () => api.analytics.getVideoRetention(videoId, period);
</script>

<template>
	<ReportSection
		v-slot="{ report }"
		title="Audience retention"
		subject="how long viewers stayed"
		:load="load"
		:reload-on="() => period"
	>
		<LineChart
			title="Share of viewers still watching, through the video"
			:points="report.buckets.map((bucket) => ({ label: formatDuration(bucket.positionSeconds), value: bucket.share }))"
			:format="formatPercent"
		/>
	</ReportSection>
</template>
