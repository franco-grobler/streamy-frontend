import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { onTestFinished, vi } from 'vitest';
import type { Router } from 'vue-router';

import { HTTP_CREATED, HTTP_OK } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import { type Answer, type Routes, stubFetch } from '@/api/testing/stub-fetch';

/** Fires `event` on what `selector` finds in `wrapper`, and lets what that asks the API settle. */
const fire = async (wrapper: Pick<VueWrapper, 'get'>, selector: string, event: string): Promise<void> => {
	await wrapper.get(selector).trigger(event);
	await flushPromises();
};

/** Presses "Try again" on a page's failure notice, and lets the request it makes settle. */
export const tryAgain = async (wrapper: VueWrapper): Promise<void> => fire(wrapper, '[role="alert"] button', 'click');

/** Fills in a component's form fields with `values`, by name, submits the form, and lets what that sends settle. */
export const submitForm = async (wrapper: VueWrapper, values: Readonly<Record<string, string>> = {}): Promise<void> => {
	await Promise.all(
		Object.entries(values).map(async ([name, value]: Readonly<[string, string]>) =>
			wrapper.get(`[name="${name}"]`).setValue(value),
		),
	);
	await fire(wrapper, 'form', 'submit');
};

/** The value of a component's form field named `name`. */
export const valueOf = (wrapper: VueWrapper, name: string): string =>
	wrapper.get<HTMLInputElement>(`[name="${name}"]`).element.value;

/** The heading of a page's failure notice. */
export const failureHeading = (wrapper: VueWrapper): string => wrapper.get('[role="alert"] h1').text();

/** What a Remove button says once the API refuses the removal it asked for. */
export const REMOVAL_REFUSED = 'It could not be removed. Try again in a moment.';

/** Presses the Remove button within `scope`, and lets the request it makes settle. */
const pressRemove = async (wrapper: VueWrapper, scope: string): Promise<void> =>
	fire(wrapper, `${scope} button`, 'click');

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

/**
 * The controls only a signed-in viewer can use, stubbed where a test is about the page around them: each has tests of
 * its own, with a session.
 */
export const SESSION_CONTROLS = { SubscribeButton: true, VideoRating: true, SaveVideo: true } as const;

/** The parts of the watch page that have their own tests and make their own requests, stubbed for the page's tests. */
export const WATCH_PAGE_PARTS = { VideoPlayer: true, VideoComments: true, UpNext: true, ...SESSION_CONTROLS } as const;

/** Types `text` into the one text area in `wrapper`, sends its form, and lets the request that makes settle. */
export const submitText = async (wrapper: Pick<VueWrapper, 'get'>, text: string): Promise<void> => {
	await wrapper.get('textarea').setValue(text);
	await fire(wrapper, 'form', 'submit');
};

/** Presses the list's "Show more" button, and lets the next page settle. */
export const showMore = async (wrapper: VueWrapper): Promise<void> => fire(wrapper, 'button.more', 'click');

/** Chooses `files` in the file field `selector`, as someone picking them would. */
export const choose = async (wrapper: VueWrapper, selector: string, ...files: readonly File[]): Promise<void> => {
	const field = wrapper.get<HTMLInputElement>(selector);
	Object.defineProperty(field.element, 'files', {
		configurable: true,
		value: { length: files.length, item: (index: number): File | undefined => files[index] },
	});
	await field.trigger('change');
	await flushPromises();
};

/** Chooses `file` in the file field `selector`, sends the form, and lets what it sends settle. */
export const chooseAndSend = async (wrapper: VueWrapper, selector: string, file: Readonly<File>): Promise<void> => {
	await choose(wrapper, selector, file);
	await submitForm(wrapper);
};

/**
 * Mounts a section of a video's edit page with `mounting`. The API answers `path`, where the section lists what it
 * shows, with the lists it is given in turn, and the rest from the routes it is given; object storage, which files go
 * to through their pre-signed URLs, takes the first one sent to it.
 */
export const sectionMount =
	(path: string, mounting: () => VueWrapper) =>
	async (lists: readonly Answer[], routes: Routes = {}): Promise<MountedWithApi> => {
		vi.stubGlobal('fetch', stubFetch([HTTP_OK]).fetch);
		return mountWithApi({ [path]: lists, ...routes }, mounting);
	};

/** The API's answer to a request for somewhere to send a file: a pre-signed PUT to storage, for the object `key`. */
export const storageTarget = (key: string): Answer => [
	HTTP_CREATED,
	{ key, url: `https://storage.test/${key}`, method: 'PUT', headers: {}, expiresAt: '2099-01-01T00:00:00Z' },
];

/**
 * Where `router` was last sent in place of the page, once `act` is done: an owner-only change the API refuses sends the
 * viewer back to the studio this way.
 */
export const replacedAfter = async (
	router: Readonly<Pick<Router, 'replace'>>,
	act: () => Promise<void>,
): Promise<unknown> => {
	const replace = vi.spyOn(router, 'replace');
	await act();
	return replace.mock.lastCall;
};

/**
 * Fakes the interval clock (and `Date` too, for a test of when something happened), so promises still settle as they do
 * in the app; the real clock is back once the test is done.
 */
export const fakeInterval = (withDate = false): void => {
	vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', ...(withDate ? (['Date'] as const) : [])] });
	onTestFinished(() => {
		vi.useRealTimers();
	});
};

/** Something mounted that asks the API again over time: its wrapper, and the requests it has sent. */
interface Refreshing {
	readonly wrapper: Pick<VueWrapper, 'unmount'>;
	readonly sentRequests: () => readonly Request[];
}

/**
 * Mounts with `mounting` while the page is out of view, on a fake interval clock, and lets `everyMs` pass; then brings
 * the page back into view and lets what that asks settle. Gives what was mounted, and how many requests it had sent
 * while out of view.
 */
export const mountAwayThenBack = async <TMounted extends Refreshing>(
	mounting: () => Promise<TMounted>,
	everyMs: number,
): Promise<{ readonly mounted: TMounted; readonly sentWhileAway: number }> => {
	fakeInterval();
	const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
	const mounted = await mounting();
	await vi.advanceTimersByTimeAsync(everyMs);
	const sentWhileAway = mounted.sentRequests().length;
	visibility.mockReturnValue('visible');
	document.dispatchEvent(new Event('visibilitychange'));
	await flushPromises();
	return { mounted, sentWhileAway };
};

/** How many requests what `mounting` mounts has sent, once it is gone, `everyMs` has passed and the viewer is back. */
export const sentOnceGone = async (mounting: () => Promise<Refreshing>, everyMs: number): Promise<number> => {
	fakeInterval();
	const { wrapper, sentRequests } = await mounting();
	wrapper.unmount();
	await vi.advanceTimersByTimeAsync(everyMs);
	document.dispatchEvent(new Event('visibilitychange'));
	return sentRequests().length;
};
