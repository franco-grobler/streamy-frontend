<script setup lang="ts">
import { useApi } from '@/api/plugin';
import LineChart from '@/components/LineChart.vue';
import ReportSection from '@/components/ReportSection.vue';
import StatTiles from '@/components/StatTiles.vue';
import type { ReportLoader, ReportPeriod } from '@/lib/analytics-period';
import { formatCount } from '@/lib/format';
import { reachFigures } from '@/lib/report-figures';
import { viewsPerDay } from '@/lib/report-points';

const { channelId, period } = defineProps<{
	channelId: string;
	/** The days the report covers. */
	period: ReportPeriod;
}>();

const api = useApi();
const load: ReportLoader<'getChannelOverview'> = async () =>
	api.analytics.getChannelOverview(channelId, { ...period, granularity: 'day' });
</script>

<template>
	<ReportSection
		v-slot="{ report }"
		title="Overview"
		subject="the channel's figures"
		:load="load"
		:reload-on="() => period"
	>
		<p v-if="report.period.approximate" class="secondary">
			The latest days are an estimate until the day's figures are counted.
		</p>
		<StatTiles :figures="reachFigures(report.totals)" />
		<LineChart title="Views per day" :points="viewsPerDay(report.series)" :format="formatCount" />
	</ReportSection>
</template>
