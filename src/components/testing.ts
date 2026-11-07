import { flushPromises, type VueWrapper } from '@vue/test-utils';

/** Presses "Try again" on a page's failure notice, and lets the request it makes settle. */
export const tryAgain = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('[role="alert"] button').trigger('click');
	await flushPromises();
};

/** The heading of a page's failure notice. */
export const failureHeading = (wrapper: VueWrapper): string => wrapper.get('[role="alert"] h1').text();
