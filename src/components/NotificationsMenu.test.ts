import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import { mountNotifications } from '@/components/notifications-testing';
import { fakeInterval, mountAwayThenBack, sentOnceGone } from '@/components/testing';
import type { MountedWithSession } from '@/session/testing';

const COUNT_PATH = '/notifications/unread-count';
const MINUTE_MS = 60_000;

const counted = (...counts: readonly number[]): readonly Answer[] => counts.map((count) => [HTTP_OK, { count }]);

const bellOf = (wrapper: VueWrapper): string | undefined => wrapper.get('button.opener').attributes('aria-label');

/** The bell, with its inbox opened on nothing. */
const openEmptyInbox = async (): Promise<MountedWithSession> => {
	const mounted = await mountNotifications({
		[COUNT_PATH]: counted(0),
		'/notifications': [[HTTP_OK, { items: [] }]],
	});
	await mounted.wrapper.get('button.opener').trigger('click');
	await flushPromises();
	return mounted;
};

describe('notification bell', () => {
	it('says how many notifications are unread, in its name and on its badge', async () => {
		const { wrapper } = await mountNotifications({ [COUNT_PATH]: counted(3) });

		expect(bellOf(wrapper)).toBe('Notifications, 3 unread');
		expect(wrapper.get('.badge').text()).toBe('3');
	});

	it('shows no badge with nothing unread', async () => {
		const { wrapper } = await mountNotifications({ [COUNT_PATH]: counted(0) });

		expect(bellOf(wrapper)).toBe('Notifications');
		expect(wrapper.find('.badge').exists()).toBe(false);
	});

	it('counts to 99 on its badge, and says "99+" past it', async () => {
		const { wrapper } = await mountNotifications({ [COUNT_PATH]: counted(140) });
		expect(wrapper.get('.badge').text()).toBe('99+');
	});

	it('keeps its count when asking again fails', async () => {
		fakeInterval();
		const { wrapper } = await mountNotifications({ [COUNT_PATH]: [...counted(3), UNAVAILABLE] });
		await vi.advanceTimersByTimeAsync(MINUTE_MS);
		await flushPromises();
		expect(bellOf(wrapper)).toBe('Notifications, 3 unread');
	});
});

describe('notification bell, over time', () => {
	it('asks again every minute while the page is in view', async () => {
		fakeInterval();
		const { wrapper } = await mountNotifications({ [COUNT_PATH]: counted(1, 4) });
		await vi.advanceTimersByTimeAsync(MINUTE_MS);
		await flushPromises();
		expect(bellOf(wrapper)).toBe('Notifications, 4 unread');
	});

	it('does not ask while the page is out of view, and asks once the viewer is back', async () => {
		const { mounted, sentWhileAway } = await mountAwayThenBack(
			async () => mountNotifications({ [COUNT_PATH]: counted(1, 2) }),
			MINUTE_MS,
		);

		expect(sentWhileAway).toBe(1);
		expect(bellOf(mounted.wrapper)).toBe('Notifications, 2 unread');
	});

	it('asks once when the viewer comes back, though the window gets focus too', async () => {
		const { sentRequests } = await mountNotifications({ [COUNT_PATH]: counted(1, 2, 3) });
		globalThis.dispatchEvent(new Event('focus'));
		document.dispatchEvent(new Event('visibilitychange'));
		await flushPromises();
		expect(sentRequests()).toHaveLength(2);
	});

	it('stops asking once it is gone', async () => {
		await expect(sentOnceGone(async () => mountNotifications({ [COUNT_PATH]: counted(1) }), MINUTE_MS)).resolves.toBe(
			1,
		);
	});
});

describe('notification bell, opening the inbox', () => {
	it('opens and closes the inbox it controls', async () => {
		const { wrapper } = await openEmptyInbox();
		const bell = wrapper.get('button.opener');

		expect(bell.attributes()).toMatchObject({ 'aria-expanded': 'true', 'aria-controls': 'notifications-inbox' });
		expect(wrapper.get('#notifications-inbox h2').text()).toBe('Notifications');
		expect(document.activeElement).toBe(wrapper.get('#notifications-inbox h2').element);
		await bell.trigger('click');
		expect(wrapper.find('#notifications-inbox').exists()).toBe(false);
	});

	it('closes on Escape, with focus back on the bell', async () => {
		const { wrapper } = await openEmptyInbox();
		await wrapper.get('#notifications-inbox button').trigger('keydown', { key: 'Escape' });

		expect(wrapper.find('#notifications-inbox').exists()).toBe(false);
		expect(document.activeElement).toBe(wrapper.get('button.opener').element);
	});

	it('closes once the viewer goes to another page', async () => {
		const { wrapper, router } = await openEmptyInbox();
		await router.push('/search?q=rye');
		await flushPromises();
		expect(wrapper.find('#notifications-inbox').exists()).toBe(false);
	});
});
