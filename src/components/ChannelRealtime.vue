<script setup lang="ts">
import { useApi } from '@/api/plugin';
import BarList from '@/components/BarList.vue';
import LineChart from '@/components/LineChart.vue';
import ReportSection from '@/components/ReportSection.vue';
import { REFRESH_MS } from '@/composables/use-refresh-while-in-view';
import type { ReportLoader } from '@/lib/analytics-period';
import { formatCount, formatHour } from '@/lib/format';

const { channelId } = defineProps<{
	channelId: string;
}>();

/** How far back the realtime figures reach when the API does not say. */
const DEFAULT_WINDOW_HOURS = 48;

const api = useApi();
const load: ReportLoader<'getChannelRealtime'> = async () => api.analytics.getChannelRealtime(channelId);
</script>

<template>
	<ReportSection
		v-slot="{ report }"
		title="Right now"
		subject="the latest figures"
		:load="load"
		:reload-on="() => channelId"
		:refresh-every="REFRESH_MS"
	>
		<p class="secondary">
			{{ formatCount(report.views ?? 0) }} views in the last {{ report.windowHours ?? DEFAULT_WINDOW_HOURS }} hours,
			counted as they happen: an estimate until each day's figures are counted.
		</p>
		<LineChart
			title="Views per hour"
			:points="(report.series ?? []).map((point) => ({ label: formatHour(point.at), value: point.views ?? 0 }))"
			:format="formatCount"
		/>
		<BarList
			title="Most viewed videos in that time"
			:points="
				(report.topVideos ?? []).map((video) => ({
					label: video.title ?? 'Untitled video',
					value: video.totals?.views ?? 0,
				}))
			"
			:format="formatCount"
		/>
	</ReportSection>
</template>
