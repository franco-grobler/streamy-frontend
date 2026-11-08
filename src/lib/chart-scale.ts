/** One point on a chart: what it is for (a day, a moment of the video, a country), and its value. */
export interface ChartPoint {
	readonly label: string;
	readonly value: number;
}

/** What every chart takes: its name, its points, and how a value reads. */
export interface ChartProps {
	/** What the chart shows, such as "Views per day": its name. */
	readonly title: string;
	readonly points: readonly ChartPoint[];
	/** How a value reads, on the axis, the labels and the table. */
	readonly format: (value: number) => string;
}

const TEN = 10;
const HALF_TEN = 5;
const TARGET_TICKS = 4;

/** The step sizes an axis counts in, within each power of ten: 1, 2, 5. */
const NICE_STEPS = [1, 2, HALF_TEN, TEN] as const;

/**
 * Ticks for an axis from `lowest` up past `highest`, always taking in 0, in clean steps (0, 5, 10, 15, 20): about four
 * steps in all. A value below zero (more subscribers left than joined) puts ticks below 0 as well (-5, 0, 5, 10).
 */
export const niceTicks = (highest: number, lowest = 0): number[] => {
	const low = Math.min(0, lowest);
	const high = Math.max(0, highest);
	if (high === low) {
		return [0, 1];
	}
	const rough = (high - low) / TARGET_TICKS;
	const magnitude = TEN ** Math.floor(Math.log10(rough));
	// The smallest clean step that fits; 10 always does, so there is always one.
	const step = Math.min(...NICE_STEPS.filter((nice) => nice * magnitude >= rough)) * magnitude;
	const bottom = Math.floor(low / step) * step;
	const top = Math.ceil(high / step) * step;
	return Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, index) => bottom + index * step);
};

/**
 * A chart of `points` in a sentence or two, for a screen reader as the chart takes focus: how many, from which to
 * which, and the highest and lowest, its values read with `format`. Nothing for no points.
 */
export const describePoints = (points: readonly ChartPoint[], format: (value: number) => string): string => {
	// Sorting keeps tied points in order, so each end of a sort is the first point of that value.
	const highest = points.toSorted((one, other) => other.value - one.value).at(0);
	const lowest = points.toSorted((one, other) => one.value - other.value).at(0);
	const [first, final] = [points.at(0), points.at(-1)];
	if (!first || !final || !highest || !lowest) {
		return '';
	}
	return (
		`${String(points.length)} points, from ${first.label} to ${final.label}. ` +
		`Highest ${format(highest.value)}, at ${highest.label}; lowest ${format(lowest.value)}, at ${lowest.label}.`
	);
};

/** The index of the point nearest `x`, of `count` points spread evenly across `width`. */
export const nearestIndex = (x: number, width: number, count: number): number => {
	if (count <= 1 || width <= 0) {
		return 0;
	}
	const index = Math.round((x / width) * (count - 1));
	return Math.min(count - 1, Math.max(0, index));
};

/** The index of the point nearest a pointer at `clientX`, of `count` spread across `plot`; the first without one. */
export const pointerIndex = (clientX: number, plot: Readonly<EventTarget> | null, count: number): number => {
	if (!(plot instanceof Element)) {
		return 0;
	}
	const box = plot.getBoundingClientRect();
	return nearestIndex(clientX - box.left, box.width, count);
};
