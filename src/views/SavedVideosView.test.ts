import type { VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { playlist, playlistAnswer, playlistVideoId, playlistVideoRoutes } from '@/api/testing/fixtures';
import { HTTP_NO_CONTENT, HTTP_NOT_FOUND, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { pressRemove, REMOVAL_REFUSED } from '@/components/testing';
import { visitAs } from '@/session/testing';

const WITH_ITEMS = playlistAnswer(2);
const EMPTY = playlistAnswer(0);

/** The page at `path`, signed in, with its list answered by `list` and anything else from `routes`. */
const visitList = async (path: string, list: readonly Answer[], routes: Routes = {}): ReturnType<typeof visitAs> =>
	visitAs(true, path, { [`/users/me${path}`]: list, ...playlistVideoRoutes(2), ...routes });

/** Where the first video is taken off each list: unliking it, or removing it from Watch later. */
const TAKE_OFF = {
	'/liked': `/videos/${playlistVideoId(1)}/rating`,
	'/watch-later': `/users/me/watch-later/${playlistVideoId(1)}`,
} as const;

/** The list at `path` with its first video taken off, that request answered with `answers`. */
const takeOffFirst = async (path: keyof typeof TAKE_OFF, answers: readonly Answer[]): ReturnType<typeof visitAs> => {
	const visited = await visitList(path, [WITH_ITEMS], { [TAKE_OFF[path]]: answers });
	await pressRemove(visited.wrapper, '.saved-video');
	return visited;
};

const removeButtons = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('.saved-video button').map((button) => button.text());

describe('liked videos page', () => {
	it('lists the videos the viewer liked, to watch within the list', async () => {
		const { wrapper } = await visitList('/liked', [WITH_ITEMS]);

		expect(wrapper.get('h1').text()).toBe('Liked videos');
		expect(wrapper.findAll('.saved-video')).toHaveLength(2);
		expect(wrapper.get('.saved-video a').attributes('href')).toBe(
			`/watch/${playlistVideoId(1)}?list=${playlist(2).id}`,
		);
		expect(removeButtons(wrapper)).toStrictEqual(['Unlike', 'Unlike']);
	});

	it('says what it will hold before anything is liked', async () => {
		const { wrapper } = await visitList('/liked', [EMPTY]);
		expect(wrapper.get('h1 + p').text()).toBe('Videos you like appear here.');
	});

	it('says so when the list cannot be loaded', async () => {
		const { wrapper } = await visitList('/liked', [UNAVAILABLE]);
		expect(wrapper.get('[role="alert"]').text()).toContain('The videos could not be loaded.');
	});

	it('sends someone signed out to sign in first', async () => {
		const { wrapper } = await visitAs(false, '/liked');
		expect(wrapper.get('h1').text()).toBe('Sign in');
	});
});

describe('watch later page', () => {
	it('lists the videos saved for later, each of which can be removed', async () => {
		const { wrapper } = await visitList('/watch-later', [WITH_ITEMS]);

		expect(wrapper.get('h1').text()).toBe('Watch later');
		expect(removeButtons(wrapper)).toStrictEqual(['Remove', 'Remove']);
	});

	it('says what it will hold before anything is saved', async () => {
		const { wrapper } = await visitList('/watch-later', [EMPTY]);
		expect(wrapper.get('h1 + p').text()).toBe('Videos you save to watch later appear here.');
	});

	it.each([
		['the API refuses it', [UNAVAILABLE], REMOVAL_REFUSED],
		['it never reaches the API', [], 'It could not be removed. Check your connection and try again.'],
	] as const)('says so when a video cannot be removed because %s', async (_case, answers, refusal) => {
		const { wrapper } = await takeOffFirst('/watch-later', answers);
		expect(wrapper.get('.saved-video [role="alert"]').text()).toBe(refusal);
	});

	it('counts a video already gone (removed in another tab, say) as removed', async () => {
		const { wrapper } = await takeOffFirst('/watch-later', [[HTTP_NOT_FOUND, { message: 'Not found.' }]]);
		expect(wrapper.get('.saved-video [role="status"]').text()).toBe('Removed from Watch later.');
	});
});

describe('saved videos, taken off their list', () => {
	it.each([
		['/liked', 'Removed from your liked videos.', ['Unliked', 'Unlike']],
		['/watch-later', 'Removed from Watch later.', ['Removed', 'Remove']],
	] as const)('on %s, saying so in its place', async (path, done, buttons) => {
		const { wrapper, sent } = await takeOffFirst(path, [[HTTP_NO_CONTENT]]);

		expect(wrapper.get('.saved-video [role="status"]').text()).toBe(done);
		expect(removeButtons(wrapper)).toStrictEqual(buttons);
		expect(sent().filter((call) => call.startsWith('DELETE'))).toHaveLength(1);
	});
});
