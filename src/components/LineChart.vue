<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue';

import { type ChartPoint, describePoints, niceTicks, pointerIndex } from '@/lib/chart-scale';

const { title, points, format } = defineProps<{
	/** What the line plots, such as "Views per day": the chart's name. */
	title: string;
	points: readonly ChartPoint[];
	/** How a value reads, on the axis, the labels and the table. */
	format: (value: number) => string;
}>();

const PERCENT = 100;
const descriptionId = useId();

const values = computed(() => points.map((point) => point.value));
// From the lowest value to the highest, always taking in 0: a value below zero is drawn below a zero line.
const ticks = computed(() => niceTicks(Math.max(0, ...values.value), Math.min(0, ...values.value)));
const bottom = computed(() => Math.min(...ticks.value));
const top = computed(() => Math.max(...ticks.value));

/** Where point `index` sits across the plot, and how high its value is, both as percentages. */
const xOf = (index: number): number => (points.length > 1 ? (index / (points.length - 1)) * PERCENT : PERCENT / 2);
const yOf = (value: number): number => PERCENT - ((value - bottom.value) / (top.value - bottom.value)) * PERCENT;

const line = computed(() =>
	points.map((point, index) => `${index === 0 ? 'M' : 'L'}${String(xOf(index))},${String(yOf(point.value))}`).join(''),
);
// Filled between the line and zero, above it or below.
const area = computed(() => {
	const zero = String(yOf(0));
	return `${line.value}L${String(xOf(points.length - 1))},${zero}L0,${zero}Z`;
});

/**
 * What the plot is, said once as it takes focus, and the keys that read it: the table is the full view, opened on
 * request.
 */
const description = computed(
	() =>
		`${describePoints(points, format)} The left and right arrow keys read each point; Home and End, the first and last.`,
);

// The point the reader is on, by pointer or keyboard; none while they are elsewhere.
const active = shallowRef<number>();
const last = computed(() => points.length - 1);

/** Each point where it is drawn: across and up the plot, as percentages. */
const plotted = computed(() => points.map((point, index) => ({ ...point, index, x: xOf(index), y: yOf(point.value) })));

// Lists of none or one, so the template draws what is there without asking whether it is.
const marked = computed(() => plotted.value.slice(active.value ?? last.value).slice(0, 1));
const read = computed(() => (active.value === undefined ? [] : marked.value));
/** The point being read, for the readout: one live region, always there, whose words change as the reader moves. */
const reading = computed(() => read.value.at(0));
const end = computed(() => (active.value === undefined ? plotted.value.slice(-1) : []));
const ends = computed(() => plotted.value.filter((point) => point.index === 0 || point.index === last.value));

const follow = (event: PointerEvent): void => {
	active.value = pointerIndex(event.clientX, event.currentTarget, points.length);
};

/** The point each key moves to, from the one the reader is on. */
const KEY_MOVES: Readonly<Record<string, (from: number) => number>> = {
	ArrowLeft: (from) => Math.max(0, from - 1),
	ArrowRight: (from) => Math.min(last.value, from + 1),
	Home: () => 0,
	End: () => last.value,
};

const step = (event: KeyboardEvent): void => {
	const move = KEY_MOVES[event.key];
	if (move !== undefined) {
		event.preventDefault();
		active.value = move(active.value ?? last.value);
	}
};
</script>

<template>
	<figure class="line-chart">
		<figcaption class="chart-title">{{ title }}</figcaption>
		<p v-if="points.length === 0" class="secondary">Nothing to show for this period yet.</p>
		<template v-else>
			<div class="chart">
				<div class="axis" aria-hidden="true">
					<span v-for="tick in ticks" :key="tick" class="tick" :style="{ insetBlockStart: `${yOf(tick)}%` }">
						{{ format(tick) }}
					</span>
				</div>
				<div
					class="plot"
					tabindex="0"
					role="group"
					:aria-label="title"
					:aria-describedby="descriptionId"
					@pointermove="follow"
					@pointerleave="active = undefined"
					@focus="active = last"
					@blur="active = undefined"
					@keydown="step"
				>
					<svg class="marks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
						<line
							v-for="tick in ticks"
							:key="tick"
							class="grid"
							:class="{ zero: tick === 0 }"
							x1="0"
							x2="100"
							:y1="yOf(tick)"
							:y2="yOf(tick)"
						/>
						<path class="area" :d="area" />
						<path class="line" :d="line" />
						<line
							v-for="point in read"
							:key="point.index"
							class="crosshair"
							:x1="point.x"
							:x2="point.x"
							y1="0"
							y2="100"
						/>
					</svg>
					<span
						v-for="point in marked"
						:key="point.index"
						class="dot"
						aria-hidden="true"
						:style="{ insetInlineStart: `${point.x}%`, insetBlockStart: `${point.y}%` }"
					/>
					<span v-for="point in end" :key="point.index" class="end-label" :style="{ insetBlockStart: `${point.y}%` }">
						{{ format(point.value) }}
					</span>
					<!--
						Always in the page, and empty while nothing is read: a screen reader says what changes inside a live
						region already there, and would miss one put in with its words.
					-->
					<p
						class="readout"
						role="status"
						:class="{ popup: reading, flipped: reading && reading.index > last / 2 }"
						:style="reading ? { insetInlineStart: `${reading.x}%` } : {}"
					>
						<template v-if="reading">
							<strong class="value">{{ format(reading.value) }}</strong>
							<span class="secondary key">{{ reading.label }}</span>
						</template>
					</p>
				</div>
				<p :id="descriptionId" hidden>{{ description }}</p>
				<div class="x-axis secondary" aria-hidden="true">
					<span v-for="point in ends" :key="point.index">{{ point.label }}</span>
				</div>
			</div>
			<details class="table-view">
				<summary>Show as a table</summary>
				<table>
					<caption class="secondary">
						{{
							title
						}}
					</caption>
					<tbody>
						<tr v-for="(point, index) in points" :key="index">
							<th scope="row">{{ point.label }}</th>
							<td>{{ format(point.value) }}</td>
						</tr>
					</tbody>
				</table>
			</details>
		</template>
	</figure>
</template>

<style scoped>
.line-chart {
	display: grid;
	gap: var(--space-3);
}

.chart-title {
	font-weight: var(--weight-semibold);
}

.chart {
	display: grid;
	grid-template-columns: var(--chart-axis-inline) 1fr var(--chart-axis-inline);
	row-gap: var(--space-2);
}

.axis,
.plot {
	position: relative;
	block-size: var(--chart-block);
}

.tick {
	position: absolute;
	inset-inline-end: var(--space-2);
	transform: translateY(-50%);
	color: var(--color-text-muted);
	font-size: var(--text-sm);
	font-variant-numeric: tabular-nums;
}

.plot {
	cursor: crosshair;
}

.marks {
	position: absolute;
	inset: 0;
	inline-size: 100%;
	block-size: 100%;
	overflow: visible;
}

.grid,
.crosshair {
	stroke: var(--color-border);
	stroke-width: 1px;
	vector-effect: non-scaling-stroke;
}

.crosshair,
.zero {
	stroke: var(--color-text-muted);
}

.area {
	fill: var(--color-chart-wash);
}

.line {
	fill: none;
	stroke: var(--color-chart);
	stroke-linecap: round;
	stroke-linejoin: round;
	stroke-width: 2px;
	vector-effect: non-scaling-stroke;
}

/* The end-dot, or the point the reader is on: 8px across, with a ring of the surface so it stands off the line. */
.dot {
	position: absolute;
	box-sizing: content-box;
	inline-size: var(--space-2);
	block-size: var(--space-2);
	border: 2px solid var(--color-bg);
	border-radius: var(--radius-pill);
	background-color: var(--color-chart);
	transform: translate(-50%, -50%);
	pointer-events: none;
}

/* The line's last value, just past its end, in the gutter right of the plot. */
.end-label {
	position: absolute;
	inset-inline-start: calc(100% + var(--space-2));
	transform: translateY(-50%);
	font-size: var(--text-sm);
	font-weight: var(--weight-medium);
}

.readout {
	position: absolute;
	inset-block-start: 0;
	display: grid;
}

/* Drawn as a popup only while it reads a point: empty, it takes no room. */
.readout.popup {
	padding: var(--space-2) var(--space-3);
	border-radius: var(--radius-control);
	transform: translateX(var(--space-3));
	pointer-events: none;
	white-space: nowrap;
}

.readout.flipped {
	transform: translateX(calc(-100% - var(--space-3)));
}

/* A short stroke of the line's colour keys the readout to it. */
.key::before {
	display: inline-block;
	inline-size: var(--space-3);
	block-size: 2px;
	margin-inline-end: var(--space-2);
	vertical-align: middle;
	background-color: var(--color-chart);
	content: '';
}

.x-axis {
	display: flex;
	grid-column: 2;
	justify-content: space-between;
}

.table-view table {
	margin-block-start: var(--space-2);
	font-variant-numeric: tabular-nums;
}

.table-view th,
.table-view td {
	padding-block: var(--space-1);
	padding-inline-end: var(--space-6);
	font-weight: var(--weight-regular);
	text-align: start;
}
</style>
