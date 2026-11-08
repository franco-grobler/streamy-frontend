import { describe, expect, it } from 'vitest';

import { fromLocalInput, toLocalInput } from '@/lib/local-time';

describe('local time fields', () => {
	it('shows a moment to the minute, and reads it back', () => {
		const shown = toLocalInput('2026-11-05T18:30:45Z');

		expect(shown).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/u);
		expect(fromLocalInput(shown)?.toISOString()).toBe('2026-11-05T18:30:00.000Z');
	});

	it.each(['', 'soon'])('reads nothing from %j', (value) => {
		expect(fromLocalInput(value)).toBeUndefined();
	});
});
