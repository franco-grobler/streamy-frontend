<script setup lang="ts">
import type { AnalyticsApi } from '@/api/domains/analytics-api.gen';
import { useApi } from '@/api/plugin';
import LineChart from '@/components/LineChart.vue';
import ReportSection from '@/components/ReportSection.vue';
import StatTiles from '@/components/StatTiles.vue';
import type { ReportPeriod } from '@/lib/analytics-period';
import { formatCount } from '@/lib/format';
import { reachFigures } from '@/lib/report-figures';
import { viewsPerDay } from '@/lib/report-points';

const { kind, subjectId, period } = defineProps<{
	/** Whether the overview is of a whole channel, or of one video. */
	kind: 'channel' | 'video';
	/** The channel's or the video's id. */
	subjectId: string;
	/** The days the report covers. */
	period: ReportPeriod;
}>();

/** What an overview shows, of a channel or of a video alike. */
type Overview = Pick<Awaited<ReturnType<AnalyticsApi['getVideoOverview']>>, 'period' | 'totals' | 'series'>;

const api = useApi();
const load = async (): Promise<Overview> =>
	kind === 'channel'
		? api.analytics.getChannelOverview(subjectId, { ...period, granularity: 'day' })
		: api.analytics.getVideoOverview(subjectId, { ...period, granularity: 'day' });
</script>

<template>
	<ReportSection
		v-slot="{ report }"
		title="Overview"
		:subject="kind === 'channel' ? `the channel's figures` : `the video's figures`"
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
