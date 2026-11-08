import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { createApiPlugin } from '@/api/plugin';
import { createStreamyApi } from '@/api/streamy';
import { playlist, playlistItem, playlistItems, playlistVideoId } from '@/api/testing/fixtures';
import { HTTP_FORBIDDEN, HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import PlaylistItems from '@/components/PlaylistItems.vue';
import { showMore } from '@/components/testing';

const PLAYLIST_ID = playlist().id;

/** The fixture playlist's item at `index`, from 1. */
const item = (index: number): ReturnType<typeof playlistItem> => playlistItem(index, playlistVideoId(index));

/** The items at `indexes`, in that order, as order() gives them. */
const inOrder = (...indexes: readonly number[]): readonly string[] =>
	indexes.map((index) => `remove-${item(index).id}`);

const itemPath = (index: number): string => `/playlists/${PLAYLIST_ID}/items/${item(index).id}`;

/**
 * The first `count` videos of the viewer's own playlist, with `routes` answering the changes made to them. Attached to
 * the document, so focus can move; vitest.setup.ts unmounts it after the test.
 */
const mountItems = async (count: number, routes: Routes = {}): Promise<MountedWithApi> =>
	mountWithApi(routes, () =>
		mount(PlaylistItems, {
			props: { playlistId: PLAYLIST_ID, firstPage: { items: playlistItems(count) }, editable: true },
			global: { stubs: { PlaylistEntry: true } },
			attachTo: document.body,
		}),
	);

/** The items listed, in order, by the ids of their Remove buttons. */
const order = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('[id^="remove-"]').map((button) => button.element.id);

/** Presses the control with the id `id`, and lets what it sends settle. */
const press = async (wrapper: VueWrapper, id: string): Promise<void> => {
	await wrapper.get(`#${id}`).trigger('click');
	await flushPromises();
};

/** Three of the viewer's videos, with `control` pressed on the one at `index`, and the API answering with `answer`. */
const pressOn = async (control: string, index: number, answer: Answer): Promise<MountedWithApi> => {
	const mounted = await mountItems(3, { [itemPath(index)]: [answer] });
	await press(mounted.wrapper, `${control}-${item(index).id}`);
	return mounted;
};

interface Move {
	readonly name: string;
	readonly control: 'up' | 'down';
	readonly index: number;
	readonly order: readonly number[];
	/** What the API is asked to do: place it after another item, or at the front. */
	readonly body: Readonly<Record<string, string>>;
}

describe('moving the videos of your playlist', () => {
	it.each<Move>([
		{
			name: 'up, after the one now before it',
			control: 'up',
			index: 3,
			order: [1, 3, 2],
			body: { afterItemId: item(1).id },
		},
		{ name: 'up to the top', control: 'up', index: 2, order: [2, 1, 3], body: {} },
		{ name: 'down', control: 'down', index: 1, order: [2, 1, 3], body: { afterItemId: item(2).id } },
	])('moves a video $name, and keeps focus on what was pressed', async ({ control, index, order: moved, body }) => {
		const { wrapper, sent, sentBodies } = await pressOn(control, index, [HTTP_OK, item(index)]);

		expect(order(wrapper)).toStrictEqual(inOrder(...moved));
		expect(sent()).toStrictEqual([`PATCH ${itemPath(index)}`]);
		await expect(sentBodies()).resolves.toStrictEqual([body]);
		expect(document.activeElement?.id).toBe(`${control}-${item(index).id}`);
	});

	it('leaves the top video where it is going up, and the bottom one going down', async () => {
		const { wrapper, sent } = await mountItems(2);
		await press(wrapper, `up-${item(1).id}`);
		await press(wrapper, `down-${item(2).id}`);

		expect(order(wrapper)).toStrictEqual(inOrder(1, 2));
		expect(sent()).toStrictEqual([]);
		expect(wrapper.get(`#up-${item(1).id}`).attributes('aria-disabled')).toBe('true');
		expect(wrapper.get(`#down-${item(2).id}`).attributes('aria-disabled')).toBe('true');
	});

	it('names the video each control acts on', async () => {
		const { wrapper } = await mountItems(2);
		const labels = wrapper.findAll('li:nth-child(2) button').map((button) => button.attributes('aria-label'));
		expect(labels).toStrictEqual(['Move video 2 up', 'Move video 2 down', 'Remove video 2']);
	});

	it('makes one change at a time', async () => {
		const { wrapper, sent } = await mountItems(3, { [itemPath(3)]: [[HTTP_OK, item(3)]] });
		await wrapper.get(`#up-${item(3).id}`).trigger('click');
		await wrapper.get(`#remove-${item(1).id}`).trigger('click');
		await flushPromises();

		expect(sent()).toStrictEqual([`PATCH ${itemPath(3)}`]);
		expect(order(wrapper)).toStrictEqual(inOrder(1, 3, 2));
	});
});

describe('removing the videos of your playlist', () => {
	it.each([
		{ index: 2, kept: [1, 3], next: 3 },
		{ index: 3, kept: [1, 2], next: 2 },
	] as const)('removes video $index, then focuses video $next', async ({ index, kept, next }) => {
		const { wrapper, sent } = await pressOn('remove', index, [HTTP_NO_CONTENT]);

		expect(sent()).toStrictEqual([`DELETE ${itemPath(index)}`]);
		expect(order(wrapper)).toStrictEqual(inOrder(...kept));
		expect(wrapper.emitted('removed')).toHaveLength(1);
		expect(document.activeElement?.id).toBe(`remove-${item(next).id}`);
	});

	it('counts a video already gone, from another tab say, as removed', async () => {
		const { wrapper } = await pressOn('remove', 2, [HTTP_NOT_FOUND, { message: 'no such item' }]);

		expect(order(wrapper)).toStrictEqual(inOrder(1, 3));
		expect(wrapper.find('[role="alert"]').exists()).toBe(false);
	});

	it('says the playlist is empty once its only video is removed', async () => {
		const { wrapper } = await mountItems(1, { [itemPath(1)]: [[HTTP_NO_CONTENT]] });
		await press(wrapper, `remove-${item(1).id}`);
		expect(wrapper.text()).toBe('This playlist has no videos yet.');
	});
});

/**
 * Two of the viewer's videos and a page more, over an API that holds every move until `answerMove` gives its answer, so
 * a test can load more while a move is on its way.
 */
const mountWithMoveHeld = async (): Promise<{
	readonly wrapper: VueWrapper;
	readonly answerMove: (answer: Response) => void;
}> => {
	const move = Promise.withResolvers<Response>();
	const api = createStreamyApi({
		baseUrl: 'https://api.streamy.test',
		fetch: async (input) =>
			new Request(input).method === 'PATCH' ? move.promise : Response.json({ items: [item(3)] }),
	});
	const wrapper = mount(PlaylistItems, {
		props: { playlistId: PLAYLIST_ID, firstPage: { items: playlistItems(2), nextCursor: 'page-2' }, editable: true },
		global: { plugins: [createApiPlugin(api)], stubs: { PlaylistEntry: true } },
		attachTo: document.body,
	});
	await flushPromises();
	return { wrapper, answerMove: move.resolve };
};

/** As mountWithMoveHeld, with video 1 already on its way down. */
const movingDown = async (): ReturnType<typeof mountWithMoveHeld> => {
	const held = await mountWithMoveHeld();
	await held.wrapper.get(`#down-${item(1).id}`).trigger('click');
	return held;
};

describe('changing your playlist, while a change is on its way', () => {
	it('says its controls do nothing until the change is through', async () => {
		const { wrapper, answerMove } = await movingDown();

		expect(wrapper.get(`#remove-${item(2).id}`).attributes('aria-disabled')).toBe('true');
		answerMove(Response.json(item(1)));
		await flushPromises();
		expect(wrapper.get(`#remove-${item(2).id}`).attributes('aria-disabled')).toBe('false');
	});

	it('keeps a page loaded meanwhile when the change is undone', async () => {
		const { wrapper, answerMove } = await movingDown();
		await showMore(wrapper);
		expect(order(wrapper)).toStrictEqual(inOrder(2, 1, 3));

		answerMove(Response.json(UNAVAILABLE[1], { status: UNAVAILABLE[0] }));
		await flushPromises();
		expect(order(wrapper)).toStrictEqual(inOrder(1, 2, 3));
		expect(wrapper.get('[role="alert"]').text()).toBe('The video could not be moved. Try again in a moment.');
	});
});

describe('changing your playlist, when the change fails', () => {
	it.each([
		{ control: 'down', verb: 'moved' },
		{ control: 'remove', verb: 'removed' },
	] as const)('puts the video back when it cannot be $verb, and says so', async ({ control, verb }) => {
		// Nothing answers, as when the connection is gone.
		const { wrapper } = await mountItems(2);
		await press(wrapper, `${control}-${item(1).id}`);

		expect(order(wrapper)).toStrictEqual(inOrder(1, 2));
		expect(wrapper.get('[role="alert"]').text()).toBe(
			`The video could not be ${verb}. Check your connection and try again.`,
		);
		expect(wrapper.emitted('removed')).toBeUndefined();
		expect(document.activeElement?.id).toBe(`${control}-${item(1).id}`);
	});

	it('says when the playlist is no longer the viewer’s to change', async () => {
		const { wrapper } = await pressOn('down', 1, [HTTP_FORBIDDEN, { message: 'forbidden' }]);
		expect(wrapper.get('[role="alert"]').text()).toBe(
			"The video could not be moved: this playlist isn't yours to change any more.",
		);
	});
});
