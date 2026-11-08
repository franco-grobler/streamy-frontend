<script setup lang="ts">
import { shallowRef, useId } from 'vue';
import { RouterLink } from 'vue-router';

import { useApi } from '@/api/plugin';
import ReportSection from '@/components/ReportSection.vue';
import type { ReportLoader, ReportPeriod } from '@/lib/analytics-period';
import { formatCount, formatPercent, formatWatchHours } from '@/lib/format';
import { RouteName } from '@/router/routes';

const { channelId, period } = defineProps<{
	channelId: string;
	/** The days the figures cover. */
	period: ReportPeriod;
}>();

type Sort = 'views' | 'watch-time' | 'engagement';

/** How the table can be ordered, by what it is ordered by. */
const SORTS: Readonly<Record<Sort, string>> = {
	views: 'Most viewed',
	'watch-time': 'Most watched',
	engagement: 'Most engaging',
};

/** The most videos the table shows: a creator's leaders, not a full export. */
const LIMIT = 20;

const api = useApi();
const sort = shallowRef<Sort>('views');
const sortId = useId();
const load: ReportLoader<'getChannelVideos'> = async () =>
	api.analytics.getChannelVideos(channelId, { ...period, sort: sort.value, limit: LIMIT });
</script>

<template>
	<ReportSection title="Your videos" subject="your videos' figures" :load="load" :reload-on="() => [period, sort]">
		<template #controls>
			<div class="field-stack">
				<label class="field-label" :for="sortId">Order</label>
				<select :id="sortId" v-model="sort" class="field" name="sort">
					<option v-for="(name, option) in SORTS" :key="option" :value="option">{{ name }}</option>
				</select>
			</div>
		</template>
		<template #default="{ report }">
			<p v-if="report.items.length === 0" class="secondary">None of your videos were watched in this period.</p>
			<div v-else class="scroll">
				<table class="figures">
					<thead>
						<tr>
							<th class="name" scope="col">Video</th>
							<th scope="col">Views</th>
							<th scope="col">Watch time</th>
							<th scope="col">Average viewed</th>
							<th scope="col">Engagement</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="video in report.items" :key="video.videoId">
							<th class="name" scope="row">
								<RouterLink :to="{ name: RouteName.StudioVideoAnalytics, params: { id: video.videoId } }">
									{{ video.title ?? 'Untitled video' }}
								</RouterLink>
							</th>
							<td>{{ formatCount(video.totals?.views ?? 0) }}</td>
							<td>{{ formatWatchHours(video.totals?.watchTimeSeconds ?? 0) }}</td>
							<td>{{ formatPercent(video.totals?.averagePercentageViewed ?? 0) }}</td>
							<td>{{ formatPercent(video.totals?.engagementRate ?? 0) }}</td>
						</tr>
					</tbody>
				</table>
			</div>
		</template>
	</ReportSection>
</template>

<style scoped>
/* On a phone the table scrolls sideways within its own box, never the page. */
.scroll {
	overflow-x: auto;
}

.figures {
	inline-size: 100%;
	border-collapse: collapse;
	font-variant-numeric: tabular-nums;
}

.figures th,
.figures td {
	padding: var(--space-2) var(--space-3);
	border-block-end: 1px solid var(--color-border);
	text-align: end;
	white-space: nowrap;
}

.figures .name {
	font-weight: var(--weight-medium);
	text-align: start;
	white-space: normal;
}
</style>
