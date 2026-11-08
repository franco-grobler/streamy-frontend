import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { inboxEntry, video } from '@/api/testing/fixtures';
import { HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { mountNotifications } from '@/components/notifications-testing';

const COUNT_PATH = '/notifications/unread-count';
const FIRST = inboxEntry(1);
const VIDEO_ID = video().id;
const NOT_FOUND: Answer = [HTTP_NOT_FOUND, { message: 'Not found.' }];
const SECOND = { ...inboxEntry(2), kind: 'new-subscriber', read: true, title: undefined, body: undefined };

const inbox = (...answers: readonly Answer[]): Routes => ({
	[COUNT_PATH]: [
		[HTTP_OK, { count: 1 }],
		[HTTP_OK, { count: 0 }],
	],
	'/notifications': answers.length === 0 ? [[HTTP_OK, { items: [FIRST, SECOND] }]] : answers,
});

/** The inbox, with marking the first notification read answered. */
const READING: Routes = { ...inbox(), [`/notifications/${FIRST.id}/read`]: [[HTTP_OK, { ...FIRST, read: true }]] };

interface OpenedInbox {
	readonly wrapper: VueWrapper;
	/** What was asked of the API, as `METHOD /path`. */
	readonly sent: () => readonly string[];
}

/** The inbox, opened from the bell, with the API answering from `routes`. */
const openInbox = async (routes: Routes): Promise<OpenedInbox> => {
	const { wrapper, sent } = await mountNotifications(routes);
	await wrapper.get('button.opener').trigger('click');
	await flushPromises();
	return { wrapper, sent };
};

/** The first notification's buttons: mark read, then dismiss. */
const MARK_READ = 0;
const DISMISS = 1;

/** The inbox with `path` answered by `answers`, after pressing the first notification's `button`. */
const pressed = async (button: number, path: string, answers: readonly Answer[]): Promise<OpenedInbox> => {
	const opened = await openInbox({ ...inbox(), [path]: answers });
	await opened.wrapper.findAll('.notification-entry button')[button]?.trigger('click');
	await flushPromises();
	return opened;
};

const entries = (wrapper: VueWrapper): readonly VueWrapper[] =>
	wrapper.findAllComponents({ name: 'NotificationEntry' });

describe('notification inbox', () => {
	it('lists the notifications, newest first, saying which are new', async () => {
		const { wrapper } = await openInbox(inbox());
		const [first, second] = entries(wrapper);

		expect(first?.get('.card-title').text()).toBe('Night swim in the Atlantic');
		expect(first?.find('.new').exists()).toBe(true);
		expect(second?.get('.card-title').text()).toBe('New subscriber');
		expect(second?.find('.new').exists()).toBe(false);
	});

	it('links each notification to what it is about', async () => {
		const { wrapper } = await openInbox(inbox());
		expect(wrapper.get('a.card-title').attributes('href')).toBe(`/watch/${VIDEO_ID}`);
	});

	it('shows a notification of a kind it does not know yet, by its title, rather than failing', async () => {
		const unknown = { ...inboxEntry(3), kind: 'live-started', title: undefined };
		const { wrapper } = await openInbox(inbox([HTTP_OK, { items: [FIRST, unknown] }]));
		expect(entries(wrapper)[1]?.get('.card-title').text()).toBe('Notification');
	});

	it('says so when there is nothing in it', async () => {
		const { wrapper } = await openInbox(inbox([HTTP_OK, { items: [] }]));
		expect(wrapper.get('#notifications-inbox').text()).toContain("You're all caught up.");
	});
});

describe('notification inbox, reading', () => {
	it('marks one notification read, and has the badge asked again', async () => {
		const { wrapper, sent } = await openInbox(READING);
		await wrapper.get('.notification-entry button').trigger('click');
		await flushPromises();

		expect(sent()).toContain(`POST /notifications/${FIRST.id}/read`);
		expect(entries(wrapper)[0]?.find('.new').exists()).toBe(false);
		expect(wrapper.find('.badge').exists()).toBe(false);
	});

	it('marks a notification read when the viewer follows it', async () => {
		const { wrapper, sent } = await openInbox(READING);
		await wrapper.get('a.card-title').trigger('click');
		await flushPromises();
		expect(sent()).toContain(`POST /notifications/${FIRST.id}/read`);
	});

	it('marks everything read at once', async () => {
		const { wrapper, sent } = await openInbox({ ...inbox(), '/notifications/read-all': [[HTTP_OK, { count: 0 }]] });
		await wrapper.get('.heading button').trigger('click');
		await flushPromises();

		expect(sent()).toContain('POST /notifications/read-all');
		expect(wrapper.find('.new').exists()).toBe(false);
	});
});

describe('notification inbox, tidying', () => {
	it('dismisses a notification', async () => {
		const { wrapper, sent } = await pressed(DISMISS, `/notifications/${FIRST.id}`, [[HTTP_NO_CONTENT]]);
		expect(sent()).toContain(`DELETE /notifications/${FIRST.id}`);
		expect(entries(wrapper)).toHaveLength(1);
	});

	it.each([
		['the API could not make it', [UNAVAILABLE], 'That could not be done. Try again in a moment.'],
		['it never reached the API', [], 'That could not be done. Check your connection and try again.'],
	] as const)(
		'says why when a change could not be made (%s), and keeps the notification',
		async (_case, answers, said) => {
			const { wrapper } = await pressed(DISMISS, `/notifications/${FIRST.id}`, answers);
			expect(wrapper.get('[role="alert"]').text()).toBe(said);
			expect(entries(wrapper)).toHaveLength(2);
		},
	);

	it.each([
		{ action: 'dismissing', button: DISMISS, path: `/notifications/${FIRST.id}`, left: 1 },
		{ action: 'marking read', button: MARK_READ, path: `/notifications/${FIRST.id}/read`, left: 2 },
	] as const)('takes a 404 on $action as done: the notification is gone already', async ({ button, path, left }) => {
		const { wrapper } = await pressed(button, path, [NOT_FOUND]);

		expect(wrapper.find('[role="alert"]').exists()).toBe(false);
		expect(entries(wrapper)).toHaveLength(left);
		expect(entries(wrapper)[0]?.find('.new').exists()).toBe(false);
	});
});
