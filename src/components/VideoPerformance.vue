<script setup lang="ts">
import { shallowRef, useId } from 'vue';

import { useApi } from '@/api/plugin';
import LoadFailure from '@/components/LoadFailure.vue';
import { useHeldAsync } from '@/composables/use-held-async';
import { useOwnerOnly } from '@/composables/use-owner-only';
import type { ReportPeriod } from '@/lib/analytics-period';
import { formatCount, formatPercent, formatWatchHours } from '@/lib/format';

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
// A channel's figures are its owner's alone: a 403 means this browser has the wrong channel down as the viewer's.
const ownerOnly = useOwnerOnly();
const sort = shallowRef<Sort>('views');
const sortId = useId();
const { state, held, reload } = useHeldAsync(
	async () =>
		ownerOnly(async () => api.analytics.getChannelVideos(channelId, { ...period, sort: sort.value, limit: LIMIT })),
	() => [period, sort.value],
);
</script>

<template>
	<section class="performance" aria-labelledby="performance-title">
		<h2 id="performance-title">Your videos</h2>
		<div class="field-stack">
			<label class="field-label" :for="sortId">Order</label>
			<select :id="sortId" v-model="sort" class="field" name="sort">
				<option v-for="(name, option) in SORTS" :key="option" :value="option">{{ name }}</option>
			</select>
		</div>
		<LoadFailure v-if="state.status === 'error'" what="Your videos' figures" :error="state.error" @retry="reload" />
		<p v-else-if="held === undefined" role="status">Loading your videos' figures…</p>
		<p v-else-if="held.items.length === 0" class="secondary">None of your videos were watched in this period.</p>
		<div v-else class="scroll" :class="{ stale: state.status === 'loading' }" :aria-busy="state.status === 'loading'">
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
					<tr v-for="video in held.items" :key="video.videoId">
						<th class="name" scope="row">{{ video.title ?? 'Untitled video' }}</th>
						<td>{{ formatCount(video.totals?.views ?? 0) }}</td>
						<td>{{ formatWatchHours(video.totals?.watchTimeSeconds ?? 0) }}</td>
						<td>{{ formatPercent(video.totals?.averagePercentageViewed ?? 0) }}</td>
						<td>{{ formatPercent(video.totals?.engagementRate ?? 0) }}</td>
					</tr>
				</tbody>
			</table>
		</div>
	</section>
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

.stale {
	opacity: 0.5;
}
</style>
