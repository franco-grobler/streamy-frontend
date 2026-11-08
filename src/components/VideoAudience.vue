<script setup lang="ts">
import { useApi } from '@/api/plugin';
import BarList from '@/components/BarList.vue';
import ReportSection from '@/components/ReportSection.vue';
import type { ReportLoader, VideoReportProps } from '@/lib/analytics-period';
import type { ChartPoint } from '@/lib/chart-scale';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { formatCount, formatLanguage, formatRegion } from '@/lib/format';

const { videoId, period } = defineProps<VideoReportProps>();

/** One way of splitting the audience, as the API gives it. */
type Split = DeepReadonly<{ value: string; views: number }[]> | undefined;

/** The views in each part of `split`, each named by `name`. */
const viewsBy = (split: Split, name: (value: string) => string): ChartPoint[] =>
	(split ?? []).map((part) => ({ label: name(part.value), value: part.views }));

/** Device classes as viewers know them; one the app does not know yet is shown as the API names it. */
const DEVICES: Readonly<Record<string, string>> = { mobile: 'Phone', desktop: 'Computer', tablet: 'Tablet', tv: 'TV' };
const deviceName = (value: string): string => DEVICES[value] ?? value;

const api = useApi();
const load: ReportLoader<'getVideoDemographics'> = async () => api.analytics.getVideoDemographics(videoId, period);
</script>

<template>
	<ReportSection v-slot="{ report }" title="Audience" subject="who watched" :load="load" :reload-on="() => period">
		<div class="splits">
			<BarList title="Views by country" :points="viewsBy(report.geography, formatRegion)" :format="formatCount" />
			<BarList title="Views by device" :points="viewsBy(report.device, deviceName)" :format="formatCount" />
			<BarList title="Views by language" :points="viewsBy(report.language, formatLanguage)" :format="formatCount" />
		</div>
	</ReportSection>
</template>

<style scoped>
.splits {
	display: grid;
	gap: var(--space-8);
}
</style>
