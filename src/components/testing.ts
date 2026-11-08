import { flushPromises, type VueWrapper } from '@vue/test-utils';

/** Presses "Try again" on a page's failure notice, and lets the request it makes settle. */
export const tryAgain = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('[role="alert"] button').trigger('click');
	await flushPromises();
};

/** The heading of a page's failure notice. */
export const failureHeading = (wrapper: VueWrapper): string => wrapper.get('[role="alert"] h1').text();

/** What a Remove button says once the API refuses the removal it asked for. */
export const REMOVAL_REFUSED = 'It could not be removed. Try again in a moment.';

/** Presses the Remove button within `scope`, and lets the request it makes settle. */
const pressRemove = async (wrapper: VueWrapper, scope: string): Promise<void> => {
	await wrapper.get(`${scope} button`).trigger('click');
	await flushPromises();
};

/** Presses the Remove button within `scope`, and gives what it then says went wrong. */
export const refusalOf = async (wrapper: VueWrapper, scope: string): Promise<string> => {
	await pressRemove(wrapper, scope);
	return wrapper.get(`${scope} [role="alert"]`).text();
};

/** Presses the button labelled `label`, within `within` when given, and lets what it asks the API settle. */
export const pressButton = async (wrapper: VueWrapper, label: string, within = ''): Promise<void> => {
	const button = wrapper.findAll(`${within} button`).find((candidate) => candidate.text() === label);
	await button?.trigger('click');
	await flushPromises();
};

/** The titles of a playlist's videos, as its entries show them, in order. */
export const entryTitles = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('.playlist-entry h3').map((title) => title.text());

/** Presses the list's "Show more" button, and lets the next page settle. */
export const showMore = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('button.more').trigger('click');
	await flushPromises();
};
