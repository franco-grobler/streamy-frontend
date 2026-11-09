<script setup lang="ts">
import { useApi } from '@/api/plugin';
import type { TrafficReport } from '@/api/types';
import BarList from '@/components/BarList.vue';
import ReportSection from '@/components/ReportSection.vue';
import type { VideoReportProps } from '@/lib/analytics-period';
import { formatCount } from '@/lib/format';

const { videoId, period } = defineProps<VideoReportProps>();

/** Where viewers came from, in their words, by the API's name for each source. */
const SOURCES: Readonly<Record<string, string>> = {
	feed: 'Home and subscription feeds',
	search: 'Search',
	related: 'Suggested next to other videos',
	playlist: 'Playlists',
	'channel-page': 'Your channel page',
	external: 'Other sites and apps',
};

/** A source in the viewer's words; one this app doesn't know yet (the API added it), as the API names it. */
const sourceName = (source: string): string => SOURCES[source] ?? source;

const api = useApi();
const load = async (): Promise<TrafficReport> => api.analytics.getVideoTrafficSources(videoId, period);
</script>

<template>
	<ReportSection
		v-slot="{ report }"
		title="Traffic sources"
		subject="where viewers came from"
		:load="load"
		:reload-on="() => period"
	>
		<BarList
			title="Views by where viewers came from"
			:points="report.items.map((item) => ({ label: sourceName(item.source), value: item.views }))"
			:format="formatCount"
		/>
	</ReportSection>
</template>
