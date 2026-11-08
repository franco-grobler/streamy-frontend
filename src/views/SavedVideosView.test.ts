import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { playlist, playlistAnswer, playlistItem, playlistVideoId, playlistVideoRoutes } from '@/api/testing/fixtures';
import { HTTP_NO_CONTENT, HTTP_NOT_FOUND, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { entryTitles, failureHeading } from '@/components/testing';
import { visitAs } from '@/session/testing';

const WITH_ITEMS = playlistAnswer(2);
const EMPTY = playlistAnswer(0);
const FIRST = playlistItem(1, playlistVideoId(1));

/** How the first video is taken off each list: the path that takes it, and what was done, as a failure words it. */
const TAKE_OFF = {
	'/liked': { path: `/videos/${playlistVideoId(1)}/rating`, done: 'unliked' },
	'/watch-later': { path: `/playlists/${playlist(2).id}/items/${FIRST.id}`, done: 'removed' },
} as const;
const LISTS = ['/liked', '/watch-later'] as const;

/** The page at `path`, signed in, with its list answered by `list` and anything else from `routes`. */
const visitList = async (path: string, list: readonly Answer[], routes: Routes = {}): ReturnType<typeof visitAs> =>
	visitAs(true, path, { [`/users/me${path}`]: list, ...playlistVideoRoutes(2), ...routes });

/** The list at `path` with its first video taken off (removed, or unliked), what takes it answering `answers`. */
const takeOffFirst = async (path: keyof typeof TAKE_OFF, answers: readonly Answer[]): ReturnType<typeof visitAs> => {
	const visited = await visitList(path, [WITH_ITEMS], { [TAKE_OFF[path].path]: answers });
	await visited.wrapper.get(`#remove-${FIRST.id}`).trigger('click');
	await flushPromises();
	return visited;
};

describe('liked videos page', () => {
	it('lists the videos the viewer liked, to watch within the list, each of which can be unliked', async () => {
		const { wrapper } = await visitList('/liked', [WITH_ITEMS]);

		expect(wrapper.get('h1').text()).toBe('Liked videos');
		expect(entryTitles(wrapper)).toStrictEqual(['Swim 1', 'Swim 2']);
		expect(wrapper.get('h3 a').attributes('href')).toBe(`/watch/${playlistVideoId(1)}?list=${playlist(2).id}`);
		expect(wrapper.findAll('.entry-controls button').map((button) => button.attributes('aria-label'))).toStrictEqual([
			'Unlike video 1',
			'Unlike video 2',
		]);
	});

	it('says what it will hold before anything is liked', async () => {
		const { wrapper } = await visitList('/liked', [EMPTY]);
		expect(wrapper.get('h1 + p').text()).toBe('Videos you like appear here.');
	});

	it('says so when the list cannot be loaded', async () => {
		const { wrapper } = await visitList('/liked', [UNAVAILABLE]);
		expect(failureHeading(wrapper)).toBe('The list could not be loaded');
	});

	it('sends someone signed out to sign in first', async () => {
		const { wrapper } = await visitAs(false, '/liked');
		expect(wrapper.get('h1').text()).toBe('Sign in');
	});
});

describe('watch later page', () => {
	it('lists the videos saved for later, each of which can be moved and removed', async () => {
		const { wrapper } = await visitList('/watch-later', [WITH_ITEMS]);

		expect(wrapper.get('h1').text()).toBe('Watch later');
		expect(wrapper.findAll('.entry-controls')).toHaveLength(2);
	});

	it('says what it will hold before anything is saved', async () => {
		const { wrapper } = await visitList('/watch-later', [EMPTY]);
		expect(wrapper.get('h1 + p').text()).toBe('Videos you save to watch later appear here.');
	});
});

describe('a video taken off its list', () => {
	it.each(LISTS)('leaves %s', async (path) => {
		const { wrapper, sent } = await takeOffFirst(path, [[HTTP_NO_CONTENT]]);

		expect(entryTitles(wrapper)).toStrictEqual(['Swim 2']);
		expect(sent().filter((call) => call.startsWith('DELETE'))).toStrictEqual([`DELETE ${TAKE_OFF[path].path}`]);
	});

	it.each(LISTS)('leaves %s when it had already gone (from another tab, say)', async (path) => {
		const { wrapper } = await takeOffFirst(path, [[HTTP_NOT_FOUND, { message: 'Not found.' }]]);

		expect(entryTitles(wrapper)).toStrictEqual(['Swim 2']);
		expect(wrapper.find('[role="alert"]').exists()).toBe(false);
	});

	it.each(LISTS)('stays on %s when the API refuses, saying why', async (path) => {
		const { wrapper } = await takeOffFirst(path, [UNAVAILABLE]);

		// Put back, it is asked for again; the stub answers each video once, so it is counted rather than named.
		expect(wrapper.findAll('.playlist-entry')).toHaveLength(2);
		expect(wrapper.get('[role="alert"]').text()).toBe(
			`The video could not be ${TAKE_OFF[path].done}. Try again in a moment.`,
		);
	});
});
