import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h, type Ref, shallowRef, type VNode } from 'vue';

import { channel } from '@/api/testing/fixtures';
import { holdingApi } from '@/api/testing/holding-api';
import { HTTP_NO_CONTENT, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import SubscribeButton from '@/components/SubscribeButton.vue';
import { mountWithSession, sessionAt } from '@/session/testing';

const CHANNEL_ID = channel().id;
const CHANNEL_PATH = `/${channel().handle}`;
const SUBSCRIPTION_PATH = `/channels/${CHANNEL_ID}/subscription`;
const SUBSCRIPTIONS_PATH = '/users/me/subscriptions';
const SUBSCRIBED: Answer = [
	HTTP_OK,
	{
		items: [
			{ id: 'e1d2c3b4-a596-4877-8695-a4b3c2d1e0f9', channelId: CHANNEL_ID, subscribedAt: '2026-10-01T09:00:00Z' },
		],
	},
];
const NOT_SUBSCRIBED: Answer = [HTTP_OK, { items: [] }];
const SAVED: Answer = [
	HTTP_OK,
	{ id: 'f0e1d2c3-b4a5-4697-8879-6a5b4c3d2e1f', channelId: CHANNEL_ID, subscribedAt: '2026-11-02T09:00:00Z' },
];

/** The count, and whether the viewer subscribes, answered; saving answered by `saves`. */
const answered = (subscriptions: Answer, ...saves: readonly Answer[]): Routes => ({
	[`/channels/${CHANNEL_ID}/subscribers`]: [[HTTP_OK, { channelId: CHANNEL_ID, count: 120 }]],
	[SUBSCRIPTIONS_PATH]: [subscriptions],
	[SUBSCRIPTION_PATH]: saves,
});

/** The button for the fixture channel, on its page, for a viewer signed in unless `signedIn` is false. */
const mountButton = async (routes: Routes, signedIn = true): Promise<Awaited<ReturnType<typeof mountWithSession>>> =>
	mountWithSession(routes, { path: CHANNEL_PATH, signedIn }, () =>
		mount(SubscribeButton, { props: { channelId: CHANNEL_ID } }),
	);

const pressedOf = (wrapper: VueWrapper): string | undefined => wrapper.get('button').attributes('aria-pressed');

const toggle = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('button').trigger('click');
	await flushPromises();
};

describe('subscribe button', () => {
	it('shows the subscriber count, and that the viewer subscribes', async () => {
		const { wrapper } = await mountButton(answered(SUBSCRIBED));

		expect(wrapper.get('button').text()).toBe('Subscribe');
		expect(pressedOf(wrapper)).toBe('true');
		expect(wrapper.get('span').text()).toBe('120 subscribers');
	});

	it('subscribes, counting the viewer in', async () => {
		const { wrapper, sentRequests } = await mountButton(answered(NOT_SUBSCRIBED, SAVED));
		await toggle(wrapper);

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
});

const fixtureButton = (): VNode => h(SubscribeButton, { channelId: CHANNEL_ID });

/** Buttons for the fixture channel: one, and a second once `more` holds, as a page shown after it would add. */
const buttonsFor = (more: Readonly<Ref<boolean>>): { readonly render: () => VNode[] } => ({
	render: () => (more.value ? [fixtureButton(), fixtureButton()] : [fixtureButton()]),
});

describe('subscribe buttons on one page', () => {
	it('read the viewer’s subscriptions once between them', async () => {
		const other = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';
		const { sent } = await mountWithSession(
			{ ...answered(SUBSCRIBED), [`/channels/${other}/subscribers`]: [[HTTP_OK, { channelId: other, count: 3 }]] },
			{ path: CHANNEL_PATH, signedIn: true },
			() =>
				mount({
					render: () => [h(SubscribeButton, { channelId: CHANNEL_ID }), h(SubscribeButton, { channelId: other })],
				}),
		);
		expect(sent().filter((request) => request === `GET ${SUBSCRIPTIONS_PATH}`)).toHaveLength(1);
	});

	it('read them again for a button that comes after a read that failed', async () => {
		const later = shallowRef(false);
		const count: Answer = [HTTP_OK, { channelId: CHANNEL_ID, count: 120 }];
		const { wrapper, sent } = await mountWithSession(
			{
				...answered(SUBSCRIBED),
				[`/channels/${CHANNEL_ID}/subscribers`]: [count, count],
				[SUBSCRIPTIONS_PATH]: [UNAVAILABLE, SUBSCRIBED],
			},
			{ path: CHANNEL_PATH, signedIn: true },
			() => mount(buttonsFor(later)),
		);
		later.value = true;
		await flushPromises();

		expect(wrapper.findAll('button').map((each) => each.attributes('aria-pressed'))).toStrictEqual(['true', 'true']);
		expect(sent().filter((request) => request === `GET ${SUBSCRIPTIONS_PATH}`)).toHaveLength(2);
	});
});

describe('subscribe button, as the viewer signs out', () => {
	it('drops a read that signing out overtook', async () => {
		const { session, plugins } = await sessionAt(CHANNEL_PATH, true);
		const reading = Promise.withResolvers<Response>();
		const api = holdingApi(
			({ path }) => path === SUBSCRIPTIONS_PATH,
			reading.promise,
			() => Response.json({ channelId: CHANNEL_ID, count: 120 }),
		);
		const wrapper = mount(SubscribeButton, {
			props: { channelId: CHANNEL_ID },
			global: { plugins: [...plugins, api] },
		});
		session.signOut();
		await flushPromises();
		reading.resolve(Response.json(SUBSCRIBED[1]));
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
			...answered(NOT_SUBSCRIBED, SAVED),
			[`/channels/${CHANNEL_ID}/subscribers`]: [UNAVAILABLE],
		});
		await toggle(wrapper);

		expect(pressedOf(wrapper)).toBe('true');
		expect(wrapper.find('span').exists()).toBe(false);
	});

	it.each<readonly [string, readonly Answer[]]>([
		['their subscriptions could not be read', [UNAVAILABLE]],
		[
			'they subscribe to more than can be read',
			Array.from({ length: 10 }, (): Answer => [HTTP_OK, { items: [], nextCursor: 'more' }]),
		],
	])('says it can’t tell, and does nothing when pressed, when %s', async (_case, subscriptions) => {
		const { wrapper, sent } = await mountButton({ ...answered(NOT_SUBSCRIBED), [SUBSCRIPTIONS_PATH]: subscriptions });
		await toggle(wrapper);

		expect(wrapper.get('button').attributes('aria-disabled')).toBe('true');
		expect(wrapper.get('p').text()).toBe("Can't tell here whether you subscribe to this channel.");
		expect(sent().filter((request) => request.endsWith(SUBSCRIPTION_PATH))).toStrictEqual([]);
	});

	it('asks nothing about a signed-out viewer, and asks them to sign in first', async () => {
		const { wrapper, whenSignInAsked, sent } = await mountButton(answered(SUBSCRIBED), false);
		await toggle(wrapper);

		expect(sent()).not.toContain(`GET ${SUBSCRIPTIONS_PATH}`);
		await expect(whenSignInAsked()).resolves.toMatchObject({ query: { next: CHANNEL_PATH } });
	});
});
