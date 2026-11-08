import { describe, expect, it } from 'vitest';

import { inBatches } from '@/lib/in-batches';

describe(inBatches, () => {
	it('maps every item, in order', async () => {
		await expect(
			inBatches([1, 2, 3, 4, 5], 2, async (item) => {
				await Promise.resolve();
				return item * 10;
			}),
		).resolves.toStrictEqual([10, 20, 30, 40, 50]);
	});

	it('starts a batch only once the one before has settled', async () => {
		const events: string[] = [];
		await inBatches([1, 2, 3], 2, async (item) => {
			events.push(`start ${String(item)}`);
			await Promise.resolve();
			events.push(`end ${String(item)}`);
		});

		expect(events).toStrictEqual(['start 1', 'start 2', 'end 1', 'end 2', 'start 3', 'end 3']);
	});
});
