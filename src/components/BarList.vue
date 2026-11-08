<script setup lang="ts">
import { computed } from 'vue';

import ChartFigure from '@/components/ChartFigure.vue';
import type { ChartProps } from '@/lib/chart-scale';

const { title, points, format } = defineProps<ChartProps>();

const PERCENT = 100;

const ranked = computed(() => {
	const largest = Math.max(1, ...points.map((point) => point.value));
	return [...points]
		.toSorted((first, second) => second.value - first.value)
		.map((point) => ({ label: point.label, value: point.value, width: (point.value / largest) * PERCENT }));
});
</script>

<template>
	<ChartFigure :title="title" :empty="points.length === 0">
		<ol class="bars" role="list">
			<!-- Keyed by place: labels can repeat (two codes no name is known for, two languages of one name). -->
			<li v-for="(point, index) in ranked" :key="index" class="bar-row">
				<span class="name">{{ point.label }}</span>
				<span class="track" aria-hidden="true">
					<span class="bar" :style="{ inlineSize: `${point.width}%` }" />
				</span>
				<span class="value">{{ format(point.value) }}</span>
			</li>
		</ol>
	</ChartFigure>
</template>

<style scoped>
.bars {
	display: grid;
	gap: var(--space-2);
}

/* Name, bar, value on one line; the bar takes what the other two leave. */
.bar-row {
	display: grid;
	grid-template-columns: minmax(0, var(--row-thumbnail-inline)) 1fr auto;
	align-items: center;
	column-gap: var(--space-3);
}

.track {
	block-size: var(--space-3);
}

/* Square where it grows from, rounded at its value. */
.bar {
	display: block;
	block-size: 100%;
	border-start-end-radius: var(--radius-mark);
	border-end-end-radius: var(--radius-mark);
	background-color: var(--color-chart);
}

.value {
	font-variant-numeric: tabular-nums;
}
</style>
