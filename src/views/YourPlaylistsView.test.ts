import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { playlist } from '@/api/testing/fixtures';
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import type { Playlist } from '@/api/types';
import { pressButton } from '@/components/testing';
import { sessionAt } from '@/session/testing';
import YourPlaylistsView from '@/views/YourPlaylistsView.vue';

const SWIMS = playlist(4);
const GLOVES: Playlist = {
	...playlist(0),
	id: 'a1a1a1a1-0000-4000-8000-000000000003',
	title: 'Gloves',
	visibility: 'private',
};
const WATCH_LATER: Playlist = {
	...playlist(2),
	id: 'a1a1a1a1-0000-4000-8000-000000000001',
	title: 'Watch later',
	kind: 'watch-later',
	visibility: 'private',
};

const LISTED: Answer = [HTTP_OK, { items: [WATCH_LATER, SWIMS, GLOVES] }];

/** The page, signed in, with the API answering from `routes`. */
const mountPage = async (routes: Routes): Promise<MountedWithApi> => {
	const { plugins } = await sessionAt('/playlists', true);
	return mountWithApi(routes, () =>
		mount(YourPlaylistsView, { global: { plugins: [...plugins] }, attachTo: document.body }),
	);
};

const titles = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('.playlist-row .card-title').map((title) => title.text());

/** Fills in the open dialog's playlist form, with `title` and, if given, `description`, and sends it. */
const sendPlaylist = async (wrapper: VueWrapper, title: string, description?: string): Promise<void> => {
	await wrapper.get('dialog[open] input[name="title"]').setValue(title);
	if (description !== undefined) {
		await wrapper.get('dialog[open] textarea').setValue(description);
	}
	await wrapper.get('dialog[open] form').trigger('submit');
	await flushPromises();
};

describe('your playlists', () => {
	it('lists the playlists the viewer made, each leading to its page', async () => {
		const { wrapper } = await mountPage({ '/playlists': [LISTED] });

		expect(titles(wrapper)).toStrictEqual(['Winter swims', 'Gloves']);
		expect(wrapper.get('.playlist-row .card-title').attributes('href')).toBe(`/playlist/${SWIMS.id}`);
		expect(
			wrapper.findAll('.playlist-row > .actions button').map((button) => button.attributes('aria-label')),
		).toStrictEqual(['Edit Winter swims', 'Delete Winter swims', 'Edit Gloves', 'Delete Gloves']);
		expect(wrapper.findAll('.playlist-row .facts span').map((fact) => fact.text())).toStrictEqual([
			'4 videos',
			'Public',
			'0 videos',
			'Private',
		]);
	});

	it('says when the viewer has made none', async () => {
		const { wrapper } = await mountPage({ '/playlists': [[HTTP_OK, { items: [WATCH_LATER] }]] });
		expect(wrapper.get('.heading-row + p').text()).toBe(
			'You have no playlists yet. Make one here, or save a video to one from its page.',
		);
	});

	it('makes a playlist, then reads the list again', async () => {
		const made: Playlist = { ...GLOVES, id: 'a1a1a1a1-0000-4000-8000-000000000009', title: 'Night swims' };
		const { wrapper, sent, sentBodies } = await mountPage({
			'/playlists': [
				[HTTP_OK, { items: [GLOVES] }],
				[HTTP_CREATED, made],
				[HTTP_OK, { items: [GLOVES, made] }],
			],
		});
		await pressButton(wrapper, 'New playlist');
		await sendPlaylist(wrapper, 'Night swims', 'After dark. ');

		expect(sent()).toStrictEqual(['GET /playlists', 'POST /playlists', 'GET /playlists']);
		await expect(sentBodies()).resolves.toStrictEqual([
			{ title: 'Night swims', description: 'After dark.', visibility: 'private' },
		]);
		expect(titles(wrapper)).toStrictEqual(['Gloves', 'Night swims']);
		expect(wrapper.find('dialog[open]').exists()).toBe(false);
	});
});

const NIGHT_SWIMS: Playlist = { ...GLOVES, id: 'a1a1a1a1-0000-4000-8000-000000000004', title: 'Night swims' };

/**
 * The page with both pages of the list loaded: Gloves on the first, Night swims after "Show more playlists". Gloves's
 * own path answers `answers`. Nothing answers a third read of the list, so a change that read it again would fail it.
 */
const bothPagesLoaded = async (answers: readonly Answer[]): Promise<MountedWithApi> => {
	const mounted = await mountPage({
		'/playlists': [
			[HTTP_OK, { items: [GLOVES], nextCursor: 'page-2' }],
			[HTTP_OK, { items: [NIGHT_SWIMS] }],
		],
		[`/playlists/${GLOVES.id}`]: answers,
	});
	await pressButton(mounted.wrapper, 'Show more playlists');
	return mounted;
};

/** Every request sent after both pages were read. */
const sentSinceLoaded = ({ sent }: MountedWithApi): readonly string[] => sent().slice(2);

/** Asks to delete the first playlist, Gloves, and confirms. */
const deleteIt = async (wrapper: VueWrapper): Promise<void> => {
	await pressButton(wrapper, 'Delete');
	await pressButton(wrapper, 'Delete playlist', 'dialog[open]');
};

describe('your playlists, changing one', () => {
	it('edits a playlist’s title, description and visibility, in its place in the pages loaded', async () => {
		const mittens = { ...GLOVES, title: 'Mittens' };
		const mounted = await bothPagesLoaded([[HTTP_OK, mittens]]);
		await pressButton(mounted.wrapper, 'Edit');
		await mounted.wrapper.get('dialog[open] select').setValue('public');
		await sendPlaylist(mounted.wrapper, 'Mittens');

		expect(sentSinceLoaded(mounted)).toStrictEqual([`PATCH /playlists/${GLOVES.id}`]);
		await expect(mounted.sentBodies()).resolves.toStrictEqual([
			{ title: 'Mittens', description: GLOVES.description, visibility: 'public' },
		]);
		expect(titles(mounted.wrapper)).toStrictEqual(['Mittens', 'Night swims']);
	});

	it.each(['New playlist', 'Edit'])(
		'says a blank title needs filling in, from the %s dialog, sending nothing',
		async (label) => {
			const { wrapper, sent } = await mountPage({ '/playlists': [[HTTP_OK, { items: [GLOVES] }]] });
			await pressButton(wrapper, label);
			await sendPlaylist(wrapper, '   ');

			expect(wrapper.get('dialog[open] .field-error').text()).toBe('Enter a title.');
			expect(sent()).toStrictEqual(['GET /playlists']);
		},
	);
});

/**
 * Closes the open dialog with its button labelled `how`, or with Escape: the browser closes a modal dialog itself on
 * Escape, then says so with a close event.
 */
const closeDialog = async (wrapper: VueWrapper, how: string): Promise<void> => {
	await (how === 'Escape' ? wrapper.get('dialog[open]').trigger('close') : pressButton(wrapper, how, 'dialog[open]'));
};

describe('your playlists, closing a dialog', () => {
	it.each([
		['New playlist', 'Cancel'],
		['New playlist', 'Escape'],
		['Edit', 'Cancel'],
		['Edit', 'Escape'],
		['Delete', 'Escape'],
	] as const)('closes the %s dialog with %s', async (label, how) => {
		const { wrapper } = await mountPage({ '/playlists': [[HTTP_OK, { items: [GLOVES] }]] });
		await pressButton(wrapper, label);
		await closeDialog(wrapper, how);

		expect(wrapper.find('dialog[open]').exists()).toBe(false);
	});
});

describe('your playlists, deleting one', () => {
	it.each([
		['once the API deletes it', [HTTP_NO_CONTENT] as Answer],
		['when it was already gone (deleted in another tab, say)', [HTTP_NOT_FOUND, { message: 'Not found.' }] as Answer],
	])('takes the playlist out of the pages loaded %s, and moves focus to the heading', async (_case, answer) => {
		const mounted = await bothPagesLoaded([answer]);
		await deleteIt(mounted.wrapper);

		expect(sentSinceLoaded(mounted)).toStrictEqual([`DELETE /playlists/${GLOVES.id}`]);
		expect(titles(mounted.wrapper)).toStrictEqual(['Night swims']);
		expect(mounted.wrapper.find('dialog[open]').exists()).toBe(false);
		expect(document.activeElement).toBe(mounted.wrapper.get('h1').element);
	});

	it('keeps the playlist when the viewer thinks better of it', async () => {
		const { wrapper, sent } = await mountPage({ '/playlists': [[HTTP_OK, { items: [GLOVES] }]] });
		await pressButton(wrapper, 'Delete');
		await pressButton(wrapper, 'Keep it', 'dialog[open]');

		expect(sent()).toStrictEqual(['GET /playlists']);
		expect(wrapper.find('dialog[open]').exists()).toBe(false);
	});

	it.each([
		['the API refuses it', [UNAVAILABLE], 'The playlist could not be deleted. Try again in a moment.'],
		['it never reaches the API', [], 'The playlist could not be deleted. Check your connection and try again.'],
	] as const)(
		'says why a playlist could not be deleted when %s, keeping it and the dialog',
		async (_case, answers, said) => {
			const mounted = await bothPagesLoaded(answers);
			await deleteIt(mounted.wrapper);

			expect(titles(mounted.wrapper)).toStrictEqual(['Gloves', 'Night swims']);
			expect(mounted.wrapper.get('dialog[open] [role="alert"]').text()).toBe(said);
		},
	);
});
