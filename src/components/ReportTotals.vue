<script setup lang="ts">
import { computed } from 'vue';

import type { ReportTotals } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { formatCount, formatDuration, formatPercent } from '@/lib/format';

const SECONDS_PER_HOUR = 3600;

const { totals } = defineProps<{
	/** A report's headline figures; one the report leaves out reads as nothing yet. */
	totals: DeepReadonly<ReportTotals>;
}>();

/** Each headline figure: what it is, and its value as it reads. */
const figures = computed(() => [
	{ name: 'Views', value: formatCount(totals.views ?? 0) },
	{ name: 'Watch time, hours', value: formatCount((totals.watchTimeSeconds ?? 0) / SECONDS_PER_HOUR) },
	{ name: 'Average view', value: formatDuration(totals.averageViewDurationSeconds ?? 0) },
	{ name: 'Subscribers', value: formatCount((totals.subscribersGained ?? 0) - (totals.subscribersLost ?? 0)) },
	{ name: 'Click-through rate', value: formatPercent(totals.clickThroughRate ?? 0) },
]);
</script>

<template>
	<dl class="totals">
		<div v-for="figure in figures" :key="figure.name" class="total">
			<dt class="secondary">{{ figure.name }}</dt>
			<dd class="figure">{{ figure.value }}</dd>
		</div>
	</dl>
</template>

<style scoped>
.totals {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--row-thumbnail-inline)), 1fr));
	gap: var(--space-6);
}

.total {
	display: grid;
	gap: var(--space-1);
}

.figure {
	margin: 0;
	font-size: var(--text-2xl);
	font-weight: var(--weight-semibold);
}
</style>
