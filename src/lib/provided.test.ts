import { describe, expect, it } from 'vitest';
import { createApp } from 'vue';

import { provided } from '@/lib/provided';

describe(provided, () => {
	it('gives a component the value its plugin provides', () => {
		const clock = provided<{ readonly now: string }>('Clock');
		const value = { now: '09:30' };
		const app = createApp({}).use(clock.plugin(value));

		expect(app.runWithContext(() => clock.use())).toBe(value);
	});

	it('says what is missing when the plugin is not installed', () => {
		const clock = provided<{ readonly now: string }>('Clock');

		expect(() => createApp({}).runWithContext(() => clock.use())).toThrow(
			'useClock() needs the Clock plugin: install createClockPlugin() in the app.',
		);
	});
});
