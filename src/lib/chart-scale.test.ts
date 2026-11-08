import { describe, expect, it } from 'vitest';

import { describePoints, nearestIndex, niceTicks, pointerIndex } from '@/lib/chart-scale';

describe(niceTicks, () => {
	it('counts up past the highest value in clean steps of 1, 2 or 5 to a power of ten', () => {
		expect(niceTicks(18)).toStrictEqual([0, 5, 10, 15, 20]);
		expect(niceTicks(1234)).toStrictEqual([0, 500, 1000, 1500]);
		expect(niceTicks(3)).toStrictEqual([0, 1, 2, 3]);
	});

	it('still draws a scale when there is nothing', () => {
		expect(niceTicks(0)).toStrictEqual([0, 1]);
	});

	it('reaches below 0 for a value below it, taking in 0 always', () => {
		expect(niceTicks(10, -3)).toStrictEqual([-5, 0, 5, 10]);
		expect(niceTicks(-2, -9)).toStrictEqual([-10, -5, 0]);
		expect(niceTicks(18, 4)).toStrictEqual([0, 5, 10, 15, 20]);
	});
});

describe(nearestIndex, () => {
	it.each([
		[0, 0],
		[49, 1],
		[100, 2],
		[140, 2],
		[-5, 0],
	] as const)('finds the point nearest %d across 100', (x, index) => {
		expect(nearestIndex(x, 100, 3)).toBe(index);
	});

	it('has only the first point for a chart with no width or one point', () => {
		expect([nearestIndex(50, 0, 3), nearestIndex(50, 100, 1)]).toStrictEqual([0, 0]);
	});
});

describe(pointerIndex, () => {
	it('has only the first point for a pointer over nothing', () => {
		expect(pointerIndex(50, new EventTarget(), 3)).toBe(0);
	});
});

const views = (value: number): string => `${String(value)} views`;

describe(describePoints, () => {
	it('says how many points, from which to which, and the first highest and lowest', () => {
		const points = [
			{ label: '1 Nov', value: 4 },
			{ label: '2 Nov', value: 18 },
			{ label: '3 Nov', value: 18 },
			{ label: '4 Nov', value: -2 },
		];

		expect(describePoints(points, views)).toBe(
			'4 points, from 1 Nov to 4 Nov. Highest 18 views, at 2 Nov; lowest -2 views, at 4 Nov.',
		);
	});

	it('says nothing of no points', () => {
		expect(describePoints([], views)).toBe('');
	});
});
