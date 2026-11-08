<script setup lang="ts">
import { useApi } from '@/api/plugin';
import ReportSection from '@/components/ReportSection.vue';
import StatTiles from '@/components/StatTiles.vue';
import type { ReportLoader, VideoReportProps } from '@/lib/analytics-period';
import { engagementFigures } from '@/lib/report-figures';

const { videoId, period } = defineProps<VideoReportProps>();

const api = useApi();
const load: ReportLoader<'getVideoEngagement'> = async () =>
	api.analytics.getVideoEngagement(videoId, { ...period, granularity: 'day' });
</script>

<template>
	<ReportSection
		v-slot="{ report }"
		title="Engagement"
		subject="how viewers took to it"
		:load="load"
		:reload-on="() => period"
	>
		<StatTiles :figures="engagementFigures(report.totals ?? {})" />
	</ReportSection>
</template>
