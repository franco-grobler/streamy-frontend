import { type DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { channel, comment, NO_CHANNEL, ownChannel, video } from '@/api/testing/fixtures';
import { HTTP_CREATED, HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import { submitText } from '@/components/testing';
import VideoComments from '@/components/VideoComments.vue';
import { formProblem, mountWithSession, type MountedWithSession } from '@/session/testing';

const VIDEO_ID = video().id;
const MINE = { ...comment('7e57c0de-0000-4c19-9e8f-0a1b2c3d4e5f', 'Mine.'), replyCount: 0 };
const MINE_PATH = `/comments/${MINE.id}`;

/** A comment the viewer wrote before this visit, from the same channel. */
const EARLIER = { ...comment('7e57c0de-0000-4c19-9e8f-0a1b2c3d4e60', 'Earlier.'), replyCount: 0 };
/** The viewer's channel, as the API says: the one that wrote MINE and EARLIER. */
const OWN: Answer = [HTTP_OK, { ...channel(), id: MINE.authorChannelId }];
/** Someone else's comment. */
const THEIRS = { ...comment(), authorChannelId: '0e0e0e0e-0e0e-4e0e-8e0e-0e0e0e0e0e0e' };

/** The edit the API saved: it answers without the author, which the entry keeps from before. */
const EDITED = { ...MINE, text: 'Mine, edited.', edited: true };
delete EDITED.author;

/**
 * The fixture video's comments, someone else's and the viewer's earlier one, its edits and deletion answered `answers`,
 * and the viewer's channel `own`.
 */
const loadComments = async (answers: readonly Answer[], own = OWN): Promise<MountedWithSession> =>
	mountWithSession(
		{
			...ownChannel(own),
			[`/videos/${VIDEO_ID}/comments`]: [
				[HTTP_OK, { items: [THEIRS, EARLIER] }],
				[HTTP_CREATED, MINE],
			],
			[MINE_PATH]: answers,
		},
		{ path: `/watch/${VIDEO_ID}` },
		// In the document, so focus can be seen moving.
		() => mount(VideoComments, { props: { videoId: VIDEO_ID }, attachTo: document.body }),
	);

/** The fixture video's comments, once the viewer has posted one, first in the list. */
const postMine = async (...answers: readonly Answer[]): Promise<MountedWithSession> => {
	const mounted = await loadComments(answers);
	await submitText(mounted.wrapper, 'Mine.');
	return mounted;
};

/** The viewer's own comment, first in the list. */
const mine = (wrapper: VueWrapper): Omit<DOMWrapper<Element>, 'exists'> => wrapper.get('li:nth-child(1)');

const edit = async (wrapper: VueWrapper): Promise<void> => {
	await mine(wrapper).get('button.edit').trigger('click');
};

/** Edits the viewer's comment to say `text`, and saves it. */
const saveEdit = async (wrapper: VueWrapper, text: string): Promise<void> => {
	await edit(wrapper);
	await submitText(mine(wrapper), text);
};

/** Asks to delete the viewer's comment and confirms it in the dialog, leaving the request unanswered. */
const confirmDelete = async (wrapper: VueWrapper): Promise<void> => {
	await mine(wrapper).get('button.delete').trigger('click');
	await mine(wrapper).get('dialog[open] button.confirm').trigger('click');
};

describe('comment entry, for the viewer', () => {
	it("offers to edit or delete the comments of the viewer's channel, and to report the others", async () => {
		const { wrapper } = await postMine();
		const actions = (index: number): readonly string[] =>
			wrapper
				.get(`li:nth-child(${String(index)})`)
				.findAll('button.reply, button.edit, button.delete, button.report')
				.map((button) => button.text());

		expect(actions(1)).toStrictEqual(['Reply', 'Edit', 'Delete']);
		expect(actions(2)).toStrictEqual(['Reply', 'Report']);
		expect(actions(3)).toStrictEqual(['Reply', 'Edit', 'Delete']);
	});

	it("offers to edit the viewer's earlier comment as soon as the comments show, before they post", async () => {
		const { wrapper } = await loadComments([]);
		expect(wrapper.get('li:nth-child(2)').find('button.edit').exists()).toBe(true);
	});

	it.each([
		["the API can't say which channel is theirs", UNAVAILABLE],
		['they have no channel', NO_CHANNEL],
	])('offers Report on every comment when %s', async (_case, own) => {
		const { wrapper } = await loadComments([], own);
		const earlier = wrapper.get('li:nth-child(2)');

		expect(earlier.find('button.edit').exists()).toBe(false);
		expect(earlier.find('button.report').exists()).toBe(true);
	});

	it('forgets which comments are theirs when they sign out', async () => {
		const { wrapper, session } = await postMine();
		session.signOut();
		await nextTick();

		expect(mine(wrapper).find('button.edit').exists()).toBe(false);
	});
});

describe('comment entry, editing', () => {
	it('edits the comment in place, starting from its text', async () => {
		const { wrapper, sentBodies } = await postMine([HTTP_OK, EDITED]);
		await edit(wrapper);
		expect(mine(wrapper).get('textarea').element).toHaveProperty('value', 'Mine.');

		await submitText(mine(wrapper), '  Mine, edited.  ');
		await expect(sentBodies()).resolves.toContainEqual({ text: 'Mine, edited.' });
		expect(mine(wrapper).get('.text').text()).toBe('Mine, edited.');
	});

	it('says the comment was edited, keeping its author', async () => {
		const { wrapper } = await postMine([HTTP_OK, EDITED]);
		await saveEdit(wrapper, 'Mine, edited.');

		expect(mine(wrapper).get('.byline').text()).toContain('(edited)');
		expect(mine(wrapper).get('.author').text()).toBe('Harbour Lights');
		expect(mine(wrapper).find('form').exists()).toBe(false);
	});

	it('says it is saving while it saves', async () => {
		const { wrapper } = await postMine([HTTP_OK, EDITED]);
		await edit(wrapper);
		await mine(wrapper).get('form').trigger('submit');
		expect(mine(wrapper).get('button[type="submit"]').text()).toBe('Saving…');
	});

	it('puts focus in the text to edit, and back on Edit once cancelled with Escape or saved', async () => {
		const { wrapper } = await postMine([HTTP_OK, EDITED]);
		await edit(wrapper);
		expect(document.activeElement).toBe(mine(wrapper).get('textarea').element);

		await mine(wrapper).get('textarea').trigger('keydown', { key: 'Escape' });
		expect(mine(wrapper).find('form').exists()).toBe(false);
		expect(document.activeElement).toBe(mine(wrapper).get('button.edit').element);

		await saveEdit(wrapper, 'Mine, edited.');
		expect(document.activeElement).toBe(mine(wrapper).get('button.edit').element);
	});

	it('leaves the comment as it was when the edit is cancelled', async () => {
		const { wrapper, sentRequests } = await postMine();
		await edit(wrapper);
		await mine(wrapper).get('button.cancel').trigger('click');

		expect(mine(wrapper).get('.text').text()).toBe('Mine.');
		expect(sentRequests().map((request) => request.method)).toStrictEqual(['GET', 'GET', 'POST']);
	});
});

describe('comment entry, deleting', () => {
	it('asks first, then deletes the comment, which keeps its place', async () => {
		const { wrapper, sentRequests } = await postMine([HTTP_NO_CONTENT]);
		await confirmDelete(wrapper);
		expect(mine(wrapper).get('button.confirm').text()).toBe('Deleting…');

		await flushPromises();
		expect(sentRequests().map((request) => request.method)).toStrictEqual(['GET', 'GET', 'POST', 'DELETE']);
		expect(mine(wrapper).text()).toBe('This comment was deleted.');
	});

	it('takes a comment already gone as deleted', async () => {
		const { wrapper } = await postMine([HTTP_NOT_FOUND, { message: 'Comment not found.' }]);
		await confirmDelete(wrapper);
		await flushPromises();

		expect(mine(wrapper).text()).toBe('This comment was deleted.');
		expect(mine(wrapper).find('dialog[open]').exists()).toBe(false);
	});

	it('asks in a dialog before deleting, and keeps the comment when told to', async () => {
		const { wrapper, sent } = await postMine();
		await mine(wrapper).get('button.delete').trigger('click');
		expect(mine(wrapper).get('dialog[open] h2').text()).toBe('Delete your comment?');

		await mine(wrapper).get('dialog[open] button.keep').trigger('click');
		expect(mine(wrapper).find('dialog[open]').exists()).toBe(false);
		expect(sent()).not.toContain(`DELETE ${MINE_PATH}`);
	});
});

describe('comment entry, when a change cannot be saved', () => {
	it('keeps the edit, and says it could not be saved', async () => {
		const { wrapper } = await postMine(UNAVAILABLE);
		await saveEdit(wrapper, 'Mine, edited.');

		expect(formProblem(mine(wrapper))).toBe('Your changes could not be saved. Try again in a moment.');
		expect(mine(wrapper).get('textarea').element).toHaveProperty('value', 'Mine, edited.');
	});

	it('keeps the comment, and says it could not be deleted', async () => {
		const { wrapper } = await postMine(UNAVAILABLE);
		await confirmDelete(wrapper);
		await flushPromises();

		expect(mine(wrapper).get('[role="alert"]').text()).toBe(
			'Your comment could not be deleted. Try again in a moment.',
		);
		expect(mine(wrapper).get('.text').text()).toBe('Mine.');
	});
});
