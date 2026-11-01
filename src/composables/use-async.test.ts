import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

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

describe('useAsync with a dependency', () => {
	it('loads again when what it depends on changes', async () => {
		const id = ref('first');
		const load = vi
			.fn<() => Promise<string>>()
			.mockResolvedValueOnce('video first')
			.mockResolvedValueOnce('video second');
		const { state } = useAsync(load, () => id.value);
		await flushPromises();
		id.value = 'second';
		await flushPromises();
		expect(load).toHaveBeenCalledTimes(2);
		expect(state.value).toStrictEqual({ status: 'ready', data: 'video second' });
	});

	it.each([
		[
			'answer',
			(late: Readonly<PromiseWithResolvers<string>>): void => {
				late.resolve('first');
			},
		],
		[
			'failure',
			(late: Readonly<PromiseWithResolvers<string>>): void => {
				late.reject(new Error('offline'));
			},
		],
	])("keeps the latest answer when an earlier load's %s arrives after it", async (_outcome, settle) => {
		const late = Promise.withResolvers<string>();
		const load = vi.fn<() => Promise<string>>().mockReturnValueOnce(late.promise).mockResolvedValueOnce('second');
		const { state, reload } = useAsync(load);
		await reload();
		settle(late);
		await flushPromises();
		expect(state.value).toStrictEqual({ status: 'ready', data: 'second' });
	});
});
