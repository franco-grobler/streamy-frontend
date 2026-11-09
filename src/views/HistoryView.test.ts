import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { watchedVideo } from '@/api/testing/fixtures';
import { holdingApi } from '@/api/testing/holding-api';
import { HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { pressButton, refusalOf, REMOVAL_REFUSED, showMore } from '@/components/testing';
import { sessionAt, visitAs } from '@/session/testing';
import HistoryView from '@/views/HistoryView.vue';

const FIRST_ID = '6f1c2a9e-3b4d-4c5e-8f60-718293a40001';
const SECOND_ID = '6f1c2a9e-3b4d-4c5e-8f60-718293a40002';
const TWO_DAYS_AGO = new Date(Date.now() - 2 * 86_400_000).toISOString();

/** A watchable video's entry, watched two days ago: the fixture video, with `changes`, under `videoId`. */
const watched = (videoId: string, changes: Readonly<{ title?: string }> = {}): Readonly<Record<string, unknown>> => ({
	videoId,
	watchedAt: TWO_DAYS_AGO,
	unavailable: false,
	video: { ...watchedVideo(), ...changes },
});

const HISTORY: Answer = [
	HTTP_OK,
	{ items: [{ ...watched(FIRST_ID), positionSeconds: 30 }, watched(SECOND_ID, { title: 'Second' })] },
];
const EMPTY: Answer = [HTTP_OK, { items: [] }];

/*
 * The page is loaded lazily, and the file's first test pays for that import: on a loaded CI runner it ran past the
 * 5 s default, as ChannelByIdView's first visit did.
 */
const FIRST_LOAD_MS = 15_000;

/** The history page, signed in, with the history answering `history` in turn and anything else from `routes`. */
const visitHistory = async (history: readonly Answer[], routes: Routes = {}): ReturnType<typeof visitAs> =>
	visitAs(true, '/history', { '/users/me/history': history, ...routes });

describe('history page', () => {
	it('lists the videos watched, most recent first, with when, in one request', { timeout: FIRST_LOAD_MS }, async () => {
		const { wrapper, sent } = await visitHistory([HISTORY]);

		expect(wrapper.get('h1').text()).toBe('History');
		expect(wrapper.findAll('.history-entry h2, .history-entry h3').map((title) => title.text())).toStrictEqual([
			'Night swim in the Atlantic',
			'Second',
		]);
		expect(wrapper.findAll('.when time').map((when) => when.text())).toStrictEqual([
			'Watched 2 days ago',
			'Watched 2 days ago',
		]);
		// The history describes each video: none is asked for on its own.
		expect(sent().filter((call) => call.includes('/videos/'))).toStrictEqual([]);
	});

	it('says what it will hold before anything has been watched', async () => {
		const { wrapper } = await visitHistory([EMPTY]);
		expect(wrapper.text()).toContain('Videos you watch appear here.');
	});

	it('sends someone signed out to sign in first', async () => {
		const { wrapper } = await visitAs(false, '/history');
		expect(wrapper.get('h1').text()).toBe('Sign in');
	});
});

/** The texts of what `selector` finds, in order. */
const textsOf = (wrapper: VueWrapper, selector: string): readonly string[] =>
	wrapper.findAll(selector).map((found) => found.text());

/** The texts of the buttons that pause or resume recording, in order. */
const pauseButtons = (wrapper: VueWrapper): readonly string[] => textsOf(wrapper, '.controls > button');

/** What the page says in its status lines, in order. */
const statuses = (wrapper: VueWrapper): readonly string[] => textsOf(wrapper, '[role="status"]');

/** Whether recording is paused, as reading it and changing it answer. */
const RECORDING: Answer = [HTTP_OK, { paused: false }];
const PAUSED: Answer = [HTTP_OK, { paused: true }];

/** The history page, empty, with reading whether it is paused, then each change, answering `answers` in turn. */
const visitPausing = async (...answers: readonly Answer[]): ReturnType<typeof visitAs> =>
	visitHistory([EMPTY], { '/users/me/history/pause': answers });

/** The history page, with removing its first video answering `answers` in turn. */
const visitRemoving = async (...answers: readonly Answer[]): ReturnType<typeof visitAs> =>
	visitHistory([HISTORY], { [`/users/me/history/${FIRST_ID}`]: answers });

/** How many of `requests` deleted something. */
const deletesIn = (requests: readonly Request[]): number =>
	requests.filter((request) => request.method === 'DELETE').length;

/** Presses the button at `selector` twice before what it asks settles, and says how it was marked meanwhile. */
const pressTwice = async (wrapper: VueWrapper, selector: string): Promise<string | undefined> => {
	const button = wrapper.get(selector);
	await button.trigger('click');
	await button.trigger('click');
	const busy = button.attributes('aria-disabled');
	await flushPromises();
	return busy;
};

describe('whether the history is paused, as the page opens', () => {
	it.each([
		{
			state: 'on',
			read: RECORDING,
			button: 'Pause watch history',
			says: 'Watch history is on: what you watch is added.',
		},
		{
			state: 'paused',
			read: PAUSED,
			button: 'Resume watch history',
			says: "Watch history is paused: what you watch now isn't added.",
		},
	] as const)('says it is $state, and offers the one change', async ({ read, button, says }) => {
		const { wrapper } = await visitPausing(read);

		expect(pauseButtons(wrapper)).toStrictEqual([button]);
		expect(wrapper.get('[role="status"]').text()).toBe(says);
	});

	it('offers both, and says it can’t tell, when it could not read which is on', async () => {
		const { wrapper } = await visitPausing(UNAVAILABLE);

		expect(pauseButtons(wrapper)).toStrictEqual(['Pause watch history', 'Resume watch history']);
		expect(statuses(wrapper)).toStrictEqual(["Can't tell whether watch history is paused."]);
	});

	it('says it is checking, with nothing to press yet, until the read lands', async () => {
		const { plugins } = await sessionAt('/history', true);
		const reading = Promise.withResolvers<Response>();
		const api = holdingApi(
			({ path }) => path === '/users/me/history/pause',
			reading.promise,
			() => Response.json({ items: [] }),
		);
		const wrapper = mount(HistoryView, { global: { plugins: [...plugins, api] } });
		await flushPromises();
		expect(pauseButtons(wrapper)).toStrictEqual([]);
		expect(statuses(wrapper)).toStrictEqual(['Checking whether watch history is paused…']);

		reading.resolve(Response.json({ paused: false }));
		await flushPromises();
		expect(statuses(wrapper)).toStrictEqual(['Watch history is on: what you watch is added.']);
	});
});

describe('pausing and resuming the history', () => {
	it('pauses, says so, and resumes from the same button', async () => {
		const { wrapper, sentBodies } = await visitPausing(RECORDING, PAUSED, RECORDING);
		await pressButton(wrapper, 'Pause watch history');
		expect(pauseButtons(wrapper)).toStrictEqual(['Resume watch history']);
		expect(wrapper.get('[role="status"]').text()).toBe("Watch history is paused: what you watch now isn't added.");

		await pressButton(wrapper, 'Resume watch history');
		expect(pauseButtons(wrapper)).toStrictEqual(['Pause watch history']);
		expect(wrapper.get('[role="status"]').text()).toBe('Watch history is on: what you watch is added.');
		await expect(sentBodies()).resolves.toStrictEqual([{ paused: true }, { paused: false }]);
	});

	it('resumes when it could not tell, and moves focus to the button left', async () => {
		const { wrapper, sentBodies } = await visitPausing(UNAVAILABLE, RECORDING);
		const focus = vi.spyOn(wrapper.get<HTMLButtonElement>('.controls > button').element, 'focus');
		await pressButton(wrapper, 'Resume watch history');

		expect(pauseButtons(wrapper)).toStrictEqual(['Pause watch history']);
		expect(focus).toHaveBeenCalledOnce();
		await expect(sentBodies()).resolves.toStrictEqual([{ paused: false }]);
	});

	it('asks once while a change is under way, and says it is busy', async () => {
		const { wrapper, sentRequests } = await visitPausing(UNAVAILABLE, PAUSED);
		const [pause, resume] = wrapper.findAll('.controls > button');
		await pause?.trigger('click');
		await resume?.trigger('click');

		expect(pause?.attributes('aria-disabled')).toBe('true');
		expect(resume?.attributes('aria-disabled')).toBe('true');
		await flushPromises();
		expect(sentRequests().filter((request) => request.method === 'PUT')).toHaveLength(1);
		expect(wrapper.find('[role="alert"]').exists()).toBe(false);
	});
});

describe('when the history cannot be paused or resumed', () => {
	it.each([
		['an error', [UNAVAILABLE], 'Watch history could not be paused. Try again in a moment.'],
		['no network', [], 'Watch history could not be paused. Check your connection and try again.'],
	] as const)('says why it cannot be paused, after %s', async (_cause, answers, message) => {
		const { wrapper } = await visitPausing(RECORDING, ...answers);
		await pressButton(wrapper, 'Pause watch history');
		expect(wrapper.get('[role="alert"]').text()).toBe(message);
	});

	it('says so when it cannot be resumed, and stays paused', async () => {
		const { wrapper } = await visitPausing(PAUSED, UNAVAILABLE);
		await pressButton(wrapper, 'Resume watch history');

		expect(wrapper.get('[role="alert"]').text()).toBe('Watch history could not be resumed. Try again in a moment.');
		expect(wrapper.get('[role="status"]').text()).toContain('Watch history is paused');
	});
});

describe('clearing the history', () => {
	it('takes a second press, then empties the list, closes, says so and moves focus to the heading', async () => {
		// The page asks for the history, clears it, then asks again: the stub answers the one path in that order.
		const { wrapper } = await visitHistory([HISTORY, [HTTP_NO_CONTENT], EMPTY]);
		const disclosure = wrapper.get<HTMLDetailsElement>('details.clear');
		expect(disclosure.element.open).toBe(false);
		const focus = vi.spyOn(wrapper.get('h1').element, 'focus');

		disclosure.element.open = true;
		await pressButton(wrapper, 'Clear history');
		expect(wrapper.text()).toContain('Videos you watch appear here.');
		expect(disclosure.element.open).toBe(false);
		expect(statuses(wrapper)).toContain('Watch history cleared.');
		expect(focus).toHaveBeenCalledOnce();
	});

	it.each([
		['an error', [HISTORY, UNAVAILABLE], 'Watch history could not be cleared. Try again in a moment.'],
		['no network', [HISTORY], 'Watch history could not be cleared. Check your connection and try again.'],
	] as const)('says why it cannot be cleared, after %s, and keeps the list', async (_cause, answers, message) => {
		const { wrapper } = await visitHistory(answers);
		await pressButton(wrapper, 'Clear history');

		expect(wrapper.get('[role="alert"]').text()).toBe(message);
		expect(statuses(wrapper)).not.toContain('Watch history cleared.');
		expect(wrapper.findAll('.history-entry')).toHaveLength(2);
	});
});

describe('removing a video from the history', () => {
	it('counts a video already gone from the history (removed in another tab, say) as removed', async () => {
		const { wrapper } = await visitRemoving([HTTP_NOT_FOUND, { message: 'Not found.' }]);
		await pressButton(wrapper, 'Remove');

		expect(wrapper.get('.history-entry [role="status"]').text()).toBe('Removed from your history.');
		expect(wrapper.find('.history-entry [role="alert"]').exists()).toBe(false);
	});

	it('says it was removed, keeping its button in place, and asks only once', async () => {
		const { wrapper, sentRequests } = await visitRemoving([HTTP_NO_CONTENT]);
		await pressButton(wrapper, 'Remove');
		await pressButton(wrapper, 'Removed');

		const entry = wrapper.get('.history-entry');
		expect(entry.get('[role="status"]').text()).toBe('Removed from your history.');
		expect(entry.get('button').attributes('aria-disabled')).toBe('true');
		expect(deletesIn(sentRequests())).toBe(1);
	});

	it.each([
		['an error', [UNAVAILABLE], REMOVAL_REFUSED],
		['no network', [], 'It could not be removed. Check your connection and try again.'],
	] as const)('says why it cannot be removed, after %s', async (_cause, answers, message) => {
		const { wrapper } = await visitRemoving(...answers);

		await expect(refusalOf(wrapper, '.history-entry')).resolves.toBe(message);
		expect(wrapper.get('.history-entry button').text()).toBe('Remove');
	});
});

describe('a second press while clearing or removing is under way', () => {
	it.each([
		{ what: 'clearing', history: [HISTORY, [HTTP_NO_CONTENT], EMPTY], routes: {}, button: '.clear button' },
		{
			what: 'removing',
			history: [HISTORY],
			routes: { [`/users/me/history/${FIRST_ID}`]: [[HTTP_NO_CONTENT]] },
			button: '.history-entry button',
		},
	] as const)('asks nothing more while $what, and says it is busy', async ({ history, routes, button }) => {
		const { wrapper, sentRequests } = await visitHistory(history, routes);
		await expect(pressTwice(wrapper, button)).resolves.toBe('true');
		expect(deletesIn(sentRequests())).toBe(1);
	});
});

describe('a page of the history whose videos were all deleted', () => {
	it('offers more, rather than call the history empty', async () => {
		const { wrapper } = await visitHistory([
			[HTTP_OK, { items: [], nextCursor: 'after-deleted' }],
			[HTTP_OK, { items: [watched(SECOND_ID)] }],
		]);
		expect(wrapper.text()).not.toContain('Videos you watch appear here.');

		await showMore(wrapper);
		expect(wrapper.findAll('.history-entry h3').map((title) => title.text())).toStrictEqual([
			'Night swim in the Atlantic',
		]);
	});
});
