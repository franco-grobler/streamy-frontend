import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import LineChart from '@/components/LineChart.vue';
import type { ChartPoint } from '@/lib/chart-scale';

const POINTS: readonly ChartPoint[] = [
	{ label: '1 Nov', value: 4 },
	{ label: '2 Nov', value: 18 },
	{ label: '3 Nov', value: 9 },
];

const mountChart = (points: readonly ChartPoint[] = POINTS): VueWrapper =>
	mount(LineChart, { props: { title: 'Views per day', points, format: (value: number) => `${String(value)} views` } });

/** Presses `keys` on the plot, each after the last. */
const pressKeys = async (wrapper: VueWrapper, ...keys: readonly string[]): Promise<void> => {
	const [key, ...rest] = keys;
	if (key !== undefined) {
		await wrapper.get('.plot').trigger('keydown', { key });
		await pressKeys(wrapper, ...rest);
	}
};

/** The chart of POINTS, with the plot focused, as a keyboard reader would reach it. */
const focusedChart = async (): Promise<VueWrapper> => {
	const wrapper = mountChart();
	await wrapper.get('.plot').trigger('focus');
	return wrapper;
};

/** What the readout says of the point being read; nothing while none is. */
const readout = (wrapper: VueWrapper): string | undefined => {
	const said = wrapper.get('[role="status"]').text();
	return said === '' ? undefined : said;
};

/** How far down the plot each point of the line is drawn, as a percentage. */
const heightsDrawn = (wrapper: VueWrapper): readonly number[] =>
	[...(wrapper.get('path.line').attributes('d') ?? '').matchAll(/,(?<height>-?[\d.]+)/gu)].map(
		(match: Readonly<{ groups?: Readonly<Record<string, string>> }>) => Number(match.groups?.['height']),
	);

describe('line chart', () => {
	it('draws the line on clean ticks, labelling its end, with a table of every point', () => {
		const wrapper = mountChart();

		expect(wrapper.findAll('.tick').map((tick) => tick.text())).toStrictEqual([
			'0 views',
			'5 views',
			'10 views',
			'15 views',
			'20 views',
		]);
		expect(wrapper.get('.end-label').text()).toBe('9 views');
		expect(wrapper.findAll('tbody tr').map((row) => row.text())).toStrictEqual([
			'1 Nov4 views',
			'2 Nov18 views',
			'3 Nov9 views',
		]);
		expect(wrapper.get('.x-axis').text()).toBe('1 Nov3 Nov');
	});

	it('says when there is nothing to draw', () => {
		const wrapper = mountChart([]);

		expect(wrapper.text()).toContain('Nothing to show for this period yet.');
		expect(wrapper.find('svg').exists()).toBe(false);
	});
});

describe('line chart, for a screen reader and odd values', () => {
	it('describes itself briefly as it takes focus, leaving the table to be opened', () => {
		const wrapper = mountChart();
		const described = wrapper.get('.plot').attributes('aria-describedby');

		expect(wrapper.get(`[id="${String(described)}"]`).text()).toBe(
			'3 points, from 1 Nov to 3 Nov. Highest 18 views, at 2 Nov; lowest 4 views, at 1 Nov. ' +
				'The left and right arrow keys read each point; Home and End, the first and last.',
		);
		expect(wrapper.get('table').attributes('id')).toBeUndefined();
	});

	it('draws a value below zero inside the plot, under a zero line', () => {
		const wrapper = mountChart([
			{ label: '1 Nov', value: 6 },
			{ label: '2 Nov', value: -3 },
			{ label: '3 Nov', value: 4 },
		]);

		expect(wrapper.findAll('.tick').map((tick) => tick.text())).toStrictEqual([
			'-5 views',
			'0 views',
			'5 views',
			'10 views',
		]);
		expect(Math.min(...heightsDrawn(wrapper))).toBeGreaterThanOrEqual(0);
		expect(Math.max(...heightsDrawn(wrapper))).toBeLessThanOrEqual(100);
		expect(Number(wrapper.get('line.zero').attributes('y1'))).toBeCloseTo(66.67, 1);
	});

	it('keeps each row of the table apart when labels repeat', async () => {
		const warn = vi.spyOn(console, 'warn');
		const wrapper = mountChart([
			{ label: 'Mon', value: 1 },
			{ label: 'Mon', value: 2 },
		]);
		// A fortnight's days: two Mondays among new rows, which Vue can only keep apart by a key of their own.
		const fortnight = ['Sun', 'Mon', 'Mon', 'Tue'].map((label, index) => ({ label, value: index }));
		await wrapper.setProps({ points: fortnight });

		expect(wrapper.findAll('tbody tr').map((row) => row.text())).toStrictEqual([
			'Sun0 views',
			'Mon1 views',
			'Mon2 views',
			'Tue3 views',
		]);
		expect(warn).not.toHaveBeenCalled();
	});
});

describe('line chart, with one point', () => {
	it('puts a lone point in the middle', () => {
		const wrapper = mountChart([{ label: '1 Nov', value: 3 }]);

		expect(wrapper.get('.dot').attributes('style')).toContain('inset-inline-start: 50%');
	});
});

describe('line chart, read point by point', () => {
	it('reads from the last point on focus, and steps with the arrow keys', async () => {
		const wrapper = await focusedChart();
		expect(readout(wrapper)).toBe('9 views3 Nov');

		await pressKeys(wrapper, 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
		expect(readout(wrapper)).toBe('4 views1 Nov');
	});

	it('jumps to either end, ignores other keys, and lets go on blur', async () => {
		const wrapper = await focusedChart();
		await pressKeys(wrapper, 'End', 'ArrowRight', 'Home', 'Tab');
		expect(readout(wrapper)).toBe('4 views1 Nov');

		await wrapper.get('.plot').trigger('blur');
		expect(readout(wrapper)).toBeUndefined();
	});
});

describe('line chart, read by pointer', () => {
	it('follows the pointer to the nearest point, and lets go when it leaves', async () => {
		const wrapper = mountChart();
		const plot = wrapper.get('.plot');
		vi.spyOn(plot.element, 'getBoundingClientRect').mockReturnValue(
			DOMRect.fromRect({ x: 100, width: 200, height: 100 }),
		);

		await plot.trigger('pointermove', { clientX: 190 });
		expect(readout(wrapper)).toBe('18 views2 Nov');
		expect(wrapper.find('.end-label').exists()).toBe(false);

		await plot.trigger('pointerleave');
		expect(readout(wrapper)).toBeUndefined();
	});

	it('says each point in one live region, there all along, whose words change', async () => {
		const wrapper = mountChart();
		const region = wrapper.get('[role="status"]').element;
		expect(region.textContent.trim()).toBe('');
		await wrapper.get('.plot').trigger('focus');
		await pressKeys(wrapper, 'ArrowLeft');

		expect(wrapper.get('[role="status"]').element).toBe(region);
		expect(region.textContent.trim()).toBe('18 views2 Nov');
	});

	it('starts the arrow keys from the last point when nothing is read yet', async () => {
		const wrapper = mountChart();
		await wrapper.get('.plot').trigger('keydown', { key: 'ArrowLeft' });

		expect(readout(wrapper)).toBe('18 views2 Nov');
	});
});
