import { flushPromises } from '@vue/test-utils';
import { ref } from 'vue';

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
