<script setup lang="ts">
import { computed } from 'vue';

import { useApi } from '@/api/plugin';
import LineChart from '@/components/LineChart.vue';
import LoadFailure from '@/components/LoadFailure.vue';
import ReportTotals from '@/components/ReportTotals.vue';
import { useHeldAsync } from '@/composables/use-held-async';
import { useOwnerOnly } from '@/composables/use-owner-only';
import type { ReportPeriod } from '@/lib/analytics-period';
import { formatCount, formatDay } from '@/lib/format';

const { channelId, period } = defineProps<{
	channelId: string;
	/** The days the report covers. */
	period: ReportPeriod;
}>();

const api = useApi();
// A channel's figures are its owner's alone: a 403 means this browser has the wrong channel down as the viewer's.
const ownerOnly = useOwnerOnly();
const { state, held, reload } = useHeldAsync(
	async () => ownerOnly(async () => api.analytics.getChannelOverview(channelId, { ...period, granularity: 'day' })),
	() => period,
);

const views = computed(() =>
	(held.value?.series ?? []).map((point) => ({ label: formatDay(point.at), value: point.views ?? 0 })),
);
</script>

<template>
	<section class="overview" aria-labelledby="overview-title">
		<h2 id="overview-title">Overview</h2>
		<LoadFailure v-if="state.status === 'error'" what="The channel's figures" :error="state.error" @retry="reload" />
		<p v-else-if="held === undefined" role="status">Loading the channel's figures…</p>
		<div v-else class="report" :class="{ stale: state.status === 'loading' }" :aria-busy="state.status === 'loading'">
			<p v-if="held.period.approximate" class="secondary">
				The latest days are an estimate until the day's figures are counted.
			</p>
			<ReportTotals :totals="held.totals" />
			<LineChart title="Views per day" :points="views" :format="formatCount" />
		</div>
	</section>
</template>

<style scoped>
.report {
	display: grid;
	gap: var(--space-8);
	transition: opacity var(--duration-base) var(--ease-standard);
}

/* A new period loading keeps the last one in view, faded, rather than flashing empty. */
.stale {
	opacity: 0.5;
}
</style>
