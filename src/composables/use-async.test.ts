import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { useAsync } from '@/composables/use-async';

describe(useAsync, () => {
	it('is loading until the load settles, then ready with its data', async () => {
		const { state } = useAsync(vi.fn<() => Promise<string>>().mockResolvedValue('data'));
		expect(state.value).toStrictEqual({ status: 'loading' });
		await flushPromises();
		expect(state.value).toStrictEqual({ status: 'ready', data: 'data' });
	});

	it('holds the error a failed load rejected with', async () => {
		const failure = new Error('offline');
		const { state } = useAsync(vi.fn<() => Promise<string>>().mockRejectedValue(failure));
		await flushPromises();
		expect(state.value).toStrictEqual({ status: 'error', error: failure });
	});

	it('loads again from the start on reload', async () => {
		const load = vi
			.fn<() => Promise<string>>()
			.mockRejectedValueOnce(new Error('offline'))
			.mockResolvedValueOnce('data');
		const { state, reload } = useAsync(load);
		await flushPromises();
		const reloading = reload();
		expect(state.value).toStrictEqual({ status: 'loading' });
		await reloading;
		expect(state.value).toStrictEqual({ status: 'ready', data: 'data' });
		expect(load).toHaveBeenCalledTimes(2);
	});
});
