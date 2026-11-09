import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { channel } from '@/api/testing/fixtures';
import { holdingApi } from '@/api/testing/holding-api';
import { HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import SubscribeButton from '@/components/SubscribeButton.vue';
import {
	mountWithSession,
	type MountedWithSession,
	sessionAt,
	type SessionPage,
	TEST_CREDENTIALS,
} from '@/session/testing';

const CHANNEL_ID = channel().id;
const CHANNEL_PATH = `/${channel().handle}`;
const SUBSCRIPTION_PATH = `/channels/${CHANNEL_ID}/subscription`;
/** The viewer's subscription to the fixture channel, as asking about it, and subscribing to it, answer. */
const SUBSCRIBED: Answer = [
	HTTP_OK,
	{ id: 'e1d2c3b4-a596-4877-8695-a4b3c2d1e0f9', channelId: CHANNEL_ID, subscribedAt: '2026-10-01T09:00:00Z' },
];
/** The API's problem document for a viewer who does not subscribe to the channel. */
const NOT_SUBSCRIBED: Answer = [
	HTTP_NOT_FOUND,
	{
		type: 'not_found',
		title: 'Not found',
		status: HTTP_NOT_FOUND,
		detail: 'the caller does not subscribe to this channel',
		resource: 'subscription',
	},
];

/** The count answered, and whether the viewer subscribes answered by `subscription`; saving answered by `saves`. */
const answered = (subscription: Answer, ...saves: readonly Answer[]): Routes => ({
	[`/channels/${CHANNEL_ID}/subscribers`]: [[HTTP_OK, { channelId: CHANNEL_ID, count: 120 }]],
	// One path to ask, subscribe and unsubscribe: the ask is answered first.
	[SUBSCRIPTION_PATH]: [subscription, ...saves],
});

/** The button for the fixture channel, on its page, for a viewer signed in unless `signedIn` is false. */
const mountButton = async (routes: Routes, signedIn = true): Promise<MountedWithSession> =>
	mountWithSession(routes, { path: CHANNEL_PATH, signedIn }, () =>
		mount(SubscribeButton, { props: { channelId: CHANNEL_ID } }),
	);

const pressedOf = (wrapper: VueWrapper): string | undefined => wrapper.get('button').attributes('aria-pressed');

const toggle = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('button').trigger('click');
	await flushPromises();
};

/** The button for a viewer who does not subscribe, once they have pressed it and the subscription was saved. */
const subscribed = async (): Promise<MountedWithSession> => {
	const mounted = await mountButton(answered(NOT_SUBSCRIBED, SUBSCRIBED));
	await toggle(mounted.wrapper);
	return mounted;
};

/** The button, for a viewer signed in, while its ask whether they subscribe waits for `reading`. */
const mountAsking = async (
	reading: Promise<Response>,
): Promise<Pick<SessionPage, 'session'> & { readonly wrapper: VueWrapper }> => {
	const { session, plugins } = await sessionAt(CHANNEL_PATH, true);
	const api = holdingApi(
		({ path }) => path === SUBSCRIPTION_PATH,
		reading,
		() => Response.json({ channelId: CHANNEL_ID, count: 120 }),
	);
	const wrapper = mount(SubscribeButton, {
		props: { channelId: CHANNEL_ID },
		global: { plugins: [...plugins, api] },
	});
	await flushPromises();
	return { session, wrapper };
};

describe('subscribe button', () => {
	it('shows the subscriber count, and that the viewer subscribes', async () => {
		const { wrapper } = await mountButton(answered(SUBSCRIBED));

		expect(wrapper.get('button').text()).toBe('Subscribe');
		expect(pressedOf(wrapper)).toBe('true');
		expect(wrapper.get('span').text()).toBe('120 subscribers');
	});

	it('subscribes, counting the viewer in', async () => {
		const { wrapper, sentRequests } = await subscribed();

		expect(sentRequests().at(-1)?.method).toBe('PUT');
		expect(pressedOf(wrapper)).toBe('true');
		expect(wrapper.get('span').text()).toBe('121 subscribers');
	});

	it('unsubscribes, counting the viewer out', async () => {
		const { wrapper, sentRequests } = await mountButton(answered(SUBSCRIBED, [HTTP_NO_CONTENT]));
		await toggle(wrapper);

		expect(sentRequests().at(-1)?.method).toBe('DELETE');
		expect(pressedOf(wrapper)).toBe('false');
		expect(wrapper.get('span').text()).toBe('119 subscribers');
	});

	it('does nothing when pressed while it is still asking whether the viewer subscribes', async () => {
		const { wrapper } = await mountAsking(Promise.withResolvers<Response>().promise);
		await toggle(wrapper);

		expect(pressedOf(wrapper)).toBe('false');
		expect(wrapper.get('button').attributes('aria-disabled')).toBe('true');
		expect(wrapper.find('p').exists()).toBe(false);
	});
});

describe('subscribe buttons on one page', () => {
	it('ask each about its own channel, never reading every subscription the viewer holds', async () => {
		const other = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';
		const { wrapper, sent } = await mountWithSession(
			{
				...answered(SUBSCRIBED),
				[`/channels/${other}/subscribers`]: [[HTTP_OK, { channelId: other, count: 3 }]],
				[`/channels/${other}/subscription`]: [NOT_SUBSCRIBED],
			},
			{ path: CHANNEL_PATH, signedIn: true },
			() =>
				mount({
					render: () => [h(SubscribeButton, { channelId: CHANNEL_ID }), h(SubscribeButton, { channelId: other })],
				}),
		);

		expect(wrapper.findAll('button').map((each) => each.attributes('aria-pressed'))).toStrictEqual(['true', 'false']);
		expect(sent()).not.toContain('GET /users/me/subscriptions');
	});
});

describe('subscribe button, as the viewer signs in or out', () => {
	it('asks once the viewer signs in', async () => {
		const { wrapper, session, sent } = await mountButton(answered(SUBSCRIBED), false);
		await session.signIn(TEST_CREDENTIALS.username, TEST_CREDENTIALS.password, false);
		await flushPromises();

		expect(sent()).toContain(`GET ${SUBSCRIPTION_PATH}`);
		expect(pressedOf(wrapper)).toBe('true');
	});

	it('drops an ask that signing out overtook', async () => {
		const reading = Promise.withResolvers<Response>();
		const { session, wrapper } = await mountAsking(reading.promise);
		session.signOut();
		await flushPromises();
		reading.resolve(Response.json(SUBSCRIBED[1]));
		await flushPromises();

		expect(pressedOf(wrapper)).toBe('false');
	});

	it('forgets a press once the viewer signs out, and shows them unsubscribed', async () => {
		const { wrapper, session } = await subscribed();
		expect(pressedOf(wrapper)).toBe('true');

		session.signOut();
		await flushPromises();
		expect(pressedOf(wrapper)).toBe('false');
	});
});

describe('subscribe button, when something fails', () => {
	it('puts the subscription and the count back, and says so, if it cannot be saved', async () => {
		const { wrapper } = await mountButton(answered(NOT_SUBSCRIBED, UNAVAILABLE));
		await toggle(wrapper);

		expect(pressedOf(wrapper)).toBe('false');
		expect(wrapper.get('span').text()).toBe('120 subscribers');
		expect(wrapper.get('[role="alert"]').text()).toBe('Your subscription could not be saved. Try again.');
	});

	it('subscribes without a count when the count could not be had', async () => {
		const { wrapper } = await mountButton({
			...answered(NOT_SUBSCRIBED, SUBSCRIBED),
			[`/channels/${CHANNEL_ID}/subscribers`]: [UNAVAILABLE],
		});
		await toggle(wrapper);

		expect(pressedOf(wrapper)).toBe('true');
		expect(wrapper.find('span').exists()).toBe(false);
	});

	it.each<readonly [string, Answer]>([
		['the API is down', UNAVAILABLE],
		['a 404 comes from in front of the API, without its problem document', [HTTP_NOT_FOUND, '404 page not found\n']],
	])('says it can’t tell, and does nothing when pressed, when %s', async (_case, answer) => {
		const { wrapper, sent } = await mountButton(answered(answer));
		await toggle(wrapper);

		expect(wrapper.get('button').attributes('aria-disabled')).toBe('true');
		expect(wrapper.get('p').text()).toBe("Can't tell here whether you subscribe to this channel.");
		expect(sent()).not.toContain(`PUT ${SUBSCRIPTION_PATH}`);
	});

	it('asks nothing about a signed-out viewer, and asks them to sign in first', async () => {
		const { wrapper, whenSignInAsked, sent } = await mountButton(answered(SUBSCRIBED), false);
		await toggle(wrapper);

		expect(sent()).not.toContain(`GET ${SUBSCRIPTION_PATH}`);
		await expect(whenSignInAsked()).resolves.toMatchObject({ query: { next: CHANNEL_PATH } });
	});
});
