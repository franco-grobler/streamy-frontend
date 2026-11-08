import { describe, expect, it } from 'vitest';

import { periodDaysOf, periodOf } from '@/lib/analytics-period';

describe(periodOf, () => {
	it('reaches back the days given, today included', () => {
		expect(periodOf(7, new Date('2026-11-03T22:00:00Z'))).toStrictEqual({ from: '2026-10-28', to: '2026-11-03' });
	});

	// The API's days are UTC days, so the period ends on the UTC date wherever the viewer is.
	it.each([
		['east of UTC, just after midnight there', '2026-11-04T01:00:00+02:00', '2026-11-03'],
		['west of UTC, late in the evening there', '2026-11-03T22:00:00-05:00', '2026-11-04'],
	] as const)('ends on the UTC date %s', (_case, now, to) => {
		expect(periodOf(7, new Date(now)).to).toBe(to);
	});
});

describe(periodDaysOf, () => {
	it.each([
		['7', 7],
		['90', 90],
		['12', 28],
		[undefined, 28],
		[['7', '90'], 28],
	] as const)('reads %j as the last %d days', (value, days) => {
		expect(periodDaysOf(value)).toBe(days);
	});
});
