import { flushPromises, mount } from '@vue/test-utils';
import { onTestFinished, vi } from 'vitest';
import { defineComponent, h, ref, type VNode } from 'vue';

import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Routes } from '@/api/testing/stub-fetch';

/** What a composable depends on, such as a route's video, and a way to move it on once the first load has gone out. */
export const dependency = (): { readonly read: () => string; readonly change: () => Promise<void> } => {
	const value = ref('first');
	return {
		read: () => value.value,
		change: async () => {
			await flushPromises();
			value.value = 'second';
			await flushPromises();
		},
	};
};

/** How a request overtaken by a newer one still ends: with `answer`, or with a failure. Each settles `late`. */
export const lateOutcomes = <TAnswer>(
	answer: TAnswer,
): readonly (readonly [outcome: string, settle: (late: Readonly<PromiseWithResolvers<TAnswer>>) => void])[] => [
	[
		'answer',
		(late) => {
			late.resolve(answer);
		},
	],
	[
		'failure',
		(late) => {
			late.reject(new TypeError('Failed to fetch'));
		},
	],
];

/**
 * Fakes `setTimeout` and `clearTimeout` for the rest of the test, for code that waits a while (a pause in typing, a
 * round of polling). The rest stays real, so `flushPromises` still settles what is pending.
 */
export const fakeTimeouts = (): void => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	onTestFinished(() => {
		vi.useRealTimers();
	});
};

/** `value`, a tick later, as the network answers. */
export const later = async <TValue>(value: TValue): Promise<TValue> => {
	await Promise.resolve();
	return value;
};

/**
 * A request that is never answered, as a part sent to storage: it goes until its `signal` stops it, and rejects with
 * the reason it was.
 */
export const untilStopped = async ({ signal }: { readonly signal: Readonly<AbortSignal> }): Promise<string> => {
	const { promise, reject } = Promise.withResolvers<string>();
	signal.addEventListener('abort', () => {
		reject(signal.reason);
	});
	return promise;
};

/** What a composable gave, run in a component's setup with the API answering from `routes`; and what was sent. */
export interface RanComposable<TResult> extends Omit<MountedWithApi, 'wrapper'> {
	readonly result: TResult | undefined;
}

/** Runs `use` in a component's setup, as a page would, with the API answering from `routes`. */
export const runComposable = async <TResult>(routes: Routes, use: () => TResult): Promise<RanComposable<TResult>> => {
	const held: { result?: TResult } = {};
	const Harness = defineComponent({
		setup: () => {
			held.result = use();
			return (): VNode => h('div');
		},
	});
	const { wrapper: _harness, ...sent } = await mountWithApi(routes, () => mount(Harness));
	return { result: held.result, ...sent };
};
