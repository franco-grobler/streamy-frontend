import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { playlist, playlistItem, video } from '@/api/testing/fixtures';
import { HTTP_BAD_REQUEST, HTTP_CREATED, HTTP_NO_CONTENT, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import type { Playlist } from '@/api/types';
import SaveTargets from '@/components/SaveTargets.vue';

const VIDEO_ID = video().id;
const SWIMS = playlist(1);
const WATCH_LATER: Playlist = {
	...playlist(0),
	id: 'a1a1a1a1-0000-4000-8000-000000000001',
	title: 'Watch later',
	kind: 'watch-later',
	visibility: 'private',
};
const LIKED: Playlist = {
	...playlist(0),
	id: 'a1a1a1a1-0000-4000-8000-000000000002',
	title: 'Liked videos',
	kind: 'liked',
	visibility: 'private',
};
const GLOVES: Playlist = {
	...playlist(0),
	id: 'a1a1a1a1-0000-4000-8000-000000000003',
	title: 'Gloves',
	visibility: 'private',
};

const itemsOf = (one: Readonly<Playlist>): string => `/playlists/${one.id}/items`;
const EMPTY: Answer = [HTTP_OK, { items: [] }];
const SAVED = playlistItem(7, VIDEO_ID);

/** The viewer's playlists, Liked Videos among them, with the video saved to Winter swims; `changes` added or replacing. */
const routes = (changes: Routes = {}): Routes => ({
	'/playlists': [[HTTP_OK, { items: [SWIMS, LIKED, WATCH_LATER, GLOVES] }]],
	[itemsOf(WATCH_LATER)]: [EMPTY],
	[itemsOf(SWIMS)]: [[HTTP_OK, { items: [SAVED] }]],
	[itemsOf(GLOVES)]: [EMPTY],
	...changes,
});

/** Every row, as the viewer's playlists list them: Watch Later first, Winter swims holding the video. */
const EVERY_ROW = [
	['Watch later', 'false'],
	['Winter swims', 'true'],
	['Gloves', 'false'],
] as const;

interface Mounted {
	readonly wrapper: VueWrapper;
	/** Every request sent, as `METHOD /path`. */
	readonly sent: () => readonly string[];
}

const mountTargets = async (answers: Routes = routes()): Promise<Mounted> => {
	const { wrapper, sentRequests } = await mountWithApi(answers, () =>
		mount(SaveTargets, { props: { videoId: VIDEO_ID } }),
	);
	return { wrapper, sent: () => sentRequests().map((request) => `${request.method} ${new URL(request.url).pathname}`) };
};

const rows = (wrapper: VueWrapper): readonly (readonly [string, string | undefined])[] =>
	wrapper.findAll('.target').map((row) => [row.get('.name').text(), row.attributes('aria-pressed')]);

/** Presses the row for `one`, and lets what it sends settle. */
const press = async ({ wrapper }: Mounted, one: Readonly<Playlist>): Promise<void> => {
	const row = wrapper.findAll('.target').find((candidate) => candidate.get('.name').text() === one.title);
	await row?.trigger('click');
	await flushPromises();
};

/** Names the new playlist `title`, sends the form, and lets what it sends settle. */
const submitTitle = async (wrapper: VueWrapper, title: string): Promise<void> => {
	await wrapper.get('input[name="title"]').setValue(title);
	await wrapper.get('form').trigger('submit');
	await flushPromises();
};

/** A press on one playlist's row, and what it should send and show. */
interface Change {
	readonly name: string;
	readonly changes: Routes;
	readonly one: Readonly<Playlist>;
	readonly request: string;
	readonly pressed: string;
}

describe('save targets', () => {
	it('lists Watch Later first, then the viewer’s playlists, pressed where the video is', async () => {
		const { wrapper } = await mountTargets();

		expect(rows(wrapper)).toStrictEqual(EVERY_ROW);
		expect(wrapper.findAll('.target .secondary').map((label) => label.text())).toStrictEqual([
			'Private',
			'Public',
			'Private',
		]);
	});

	it.each<Change>([
		{
			name: 'saves the video to a playlist it is not in',
			changes: { [itemsOf(GLOVES)]: [EMPTY, [HTTP_CREATED, SAVED]] },
			one: GLOVES,
			request: `POST ${itemsOf(GLOVES)}`,
			pressed: 'true',
		},
		{
			name: 'takes the video out of a playlist it is in, by its item',
			changes: { [`${itemsOf(SWIMS)}/${SAVED.id}`]: [[HTTP_NO_CONTENT]] },
			one: SWIMS,
			request: `DELETE ${itemsOf(SWIMS)}/${SAVED.id}`,
			pressed: 'false',
		},
	])('$name', async ({ changes, one, request, pressed }) => {
		const mounted = await mountTargets(routes(changes));
		await press(mounted, one);

		expect(mounted.sent().at(-1)).toBe(request);
		expect(rows(mounted.wrapper)).toContainEqual([one.title, pressed]);
	});

	it('saves to Watch Later, and takes it out again, by the video', async () => {
		const later = `/users/me/watch-later/${VIDEO_ID}`;
		const mounted = await mountTargets(routes({ [later]: [[HTTP_OK, SAVED], [HTTP_NO_CONTENT]] }));
		await press(mounted, WATCH_LATER);
		expect(rows(mounted.wrapper)[0]).toStrictEqual(['Watch later', 'true']);

		await press(mounted, WATCH_LATER);
		expect(mounted.sent().slice(-2)).toStrictEqual([`PUT ${later}`, `DELETE ${later}`]);
		expect(rows(mounted.wrapper)[0]).toStrictEqual(['Watch later', 'false']);
	});
});

describe('save targets, when something fails', () => {
	it('says a change failed, and leaves the playlist as it was', async () => {
		const mounted = await mountTargets(routes({ [itemsOf(GLOVES)]: [EMPTY, UNAVAILABLE] }));
		await press(mounted, GLOVES);

		expect(mounted.wrapper.get('[role="alert"]').text()).toBe('“Gloves” could not be changed. Try again in a moment.');
		expect(rows(mounted.wrapper)[2]).toStrictEqual(['Gloves', 'false']);
	});

	it('makes one change at a time', async () => {
		const mounted = await mountTargets(routes({ [itemsOf(GLOVES)]: [EMPTY, [HTTP_CREATED, SAVED]] }));
		const gloves = mounted.wrapper.get('li:nth-child(3) .target');
		await gloves.trigger('click');
		await gloves.trigger('click');
		await press(mounted, WATCH_LATER);

		expect(mounted.sent().filter((request) => !request.startsWith('GET'))).toStrictEqual([`POST ${itemsOf(GLOVES)}`]);
	});

	it('says the playlists could not be loaded, and tries again', async () => {
		const { wrapper } = await mountTargets(routes({ '/playlists': [UNAVAILABLE, [HTTP_OK, { items: [GLOVES] }]] }));
		expect(wrapper.get('[role="alert"]').text()).toContain('Your playlists could not be loaded.');

		await wrapper.get('button').trigger('click');
		await flushPromises();
		expect(rows(wrapper)).toStrictEqual([['Gloves', 'false']]);
	});
});

const MADE: Playlist = { ...GLOVES, id: 'a1a1a1a1-0000-4000-8000-000000000009', title: 'Night swims' };

/** The targets, with a new playlist made by the form: its items answered by `saves`. */
const makeOne = async (saves: readonly Answer[], changes: Routes = {}): Promise<Mounted> => {
	const mounted = await mountTargets(
		routes({
			'/playlists': [
				[HTTP_OK, { items: [GLOVES] }],
				[HTTP_CREATED, MADE],
			],
			[itemsOf(MADE)]: saves,
			...changes,
		}),
	);
	await mounted.wrapper.get('input[name="title"]').setValue('Night swims');
	return mounted;
};

describe('save targets, making a playlist', () => {
	it('makes it with the title and visibility given, and saves the video to it', async () => {
		const { wrapper, sent } = await makeOne([[HTTP_CREATED, SAVED]]);
		await wrapper.get('select').setValue('unlisted');
		await submitTitle(wrapper, '  Night swims ');

		expect(sent().slice(-2)).toStrictEqual(['POST /playlists', `POST ${itemsOf(MADE)}`]);
		expect(rows(wrapper)).toStrictEqual([
			['Gloves', 'false'],
			['Night swims', 'true'],
		]);
		expect(wrapper.get<HTMLInputElement>('input[name="title"]').element.value).toBe('');
	});

	it('says what the API found wrong with the new playlist', async () => {
		const { wrapper } = await mountTargets(
			routes({
				'/playlists': [
					[HTTP_OK, { items: [GLOVES] }],
					[HTTP_BAD_REQUEST, { message: 'The request body failed validation.', fields: { title: ['is too long'] } }],
				],
			}),
		);
		await submitTitle(wrapper, 'Night swims');

		expect(wrapper.get('.field-error').text()).toBe('is too long');
	});
});

/** A playlist whose items run past the pages the dialog reads: each page says there is another. */
const ENDLESS: readonly Answer[] = Array.from(
	{ length: 10 },
	() => [HTTP_OK, { items: [], nextCursor: 'more' }] as const,
);

describe('save targets, when it can’t be told whether the video is in a playlist', () => {
	it.each([
		['the playlist is too long to read whole', ENDLESS, 'Too long to tell whether this video is in it.'],
		['its items can’t be read', [UNAVAILABLE], "Couldn't tell whether this video is in it."],
	] as const)('says so under its row, and leaves it alone, when %s', async (_case, answers, note) => {
		const mounted = await mountTargets(routes({ [itemsOf(GLOVES)]: answers }));
		const row = mounted.wrapper.findAll('li').at(2);
		await press(mounted, GLOVES);

		expect(row?.get('.unknown').text()).toBe(note);
		expect(row?.get('.target').attributes('aria-disabled')).toBe('true');
		expect(mounted.sent().filter((request) => !request.startsWith('GET'))).toStrictEqual([]);
	});

	it('still lists the playlists it could read, rather than failing as a whole', async () => {
		const { wrapper } = await mountTargets(routes({ [itemsOf(GLOVES)]: [UNAVAILABLE] }));
		expect(rows(wrapper)).toStrictEqual(EVERY_ROW);
	});
});

describe('save targets, making a playlist, when something else is going on', () => {
	it('saves the video to it even while another change is under way', async () => {
		const mounted = await makeOne([[HTTP_CREATED, SAVED]], { [itemsOf(GLOVES)]: [EMPTY, [HTTP_CREATED, SAVED]] });
		await mounted.wrapper.get('.target').trigger('click');
		await mounted.wrapper.get('form').trigger('submit');
		await flushPromises();

		expect(rows(mounted.wrapper)).toStrictEqual([
			['Gloves', 'true'],
			['Night swims', 'true'],
		]);
	});

	it('says the playlist is made when only saving to it failed, keeping the title', async () => {
		const { wrapper } = await makeOne([UNAVAILABLE]);
		await wrapper.get('form').trigger('submit');
		await flushPromises();

		expect(wrapper.get('form [role="alert"]').text()).toBe(
			'“Night swims” is made, but the video could not be saved to it. Try again in a moment.',
		);
		expect(rows(wrapper)).toContainEqual(['Night swims', 'false']);
		expect(wrapper.get<HTMLInputElement>('input[name="title"]').element.value).toBe('Night swims');
	});

	it('asks for a title, without asking the API, when it is nothing but spaces', async () => {
		const { wrapper, sent } = await makeOne([]);
		await submitTitle(wrapper, '   ');

		expect(wrapper.get('.field-error').text()).toBe('Enter a title.');
		expect(sent()).not.toContain('POST /playlists');
	});
});
