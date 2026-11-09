import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, listedChannel } from '@/api/testing/fixtures';
import { holdingApi } from '@/api/testing/holding-api';
import { HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, listing, NOT_FOUND_PROBLEM, UNAVAILABLE } from '@/api/testing/http';
import { type Answer, type Routes, stubRoutes } from '@/api/testing/stub-fetch';
import ChannelBells from '@/components/ChannelBells.vue';
import { submitForm } from '@/components/testing';
import type { BellLevel } from '@/lib/notifications';
import { type MountedWithSession, mountWithSession, sessionAt } from '@/session/testing';

const CHANNEL_ID = channel().id;
const LEVEL_PATH = `/channels/${CHANNEL_ID}/notification-subscription`;
const SUBSCRIPTION = {
	id: '1d2e3f40-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
	channelId: CHANNEL_ID,
	subscribedAt: '2026-09-01T09:00:00Z',
};
/** How the API reads the level of a channel that has none of its own. */
const FOLLOWS_DEFAULT: Answer = [
	HTTP_NOT_FOUND,
	{ ...NOT_FOUND_PROBLEM, detail: `channel ${CHANNEL_ID} has no level of its own: it follows the default level` },
];
const SET_ALL: Answer = [HTTP_OK, { channelId: CHANNEL_ID, level: 'all' }];

/** Whether a request reads the channel's level. */
const readsLevel = ({ method, path }: { readonly method: string; readonly path: string }): boolean =>
	method === 'GET' && path === LEVEL_PATH;

/** What the API answers about the one channel subscribed to: its record, its level as read, then each save in turn. */
interface ChannelAnswers {
	readonly named?: Answer;
	readonly read?: Answer;
	readonly saves?: readonly Answer[];
}

const routesFor = ({ named = [HTTP_OK, channel()], read = FOLLOWS_DEFAULT, saves = [] }: ChannelAnswers): Routes => ({
	'/users/me/subscriptions': [listing(SUBSCRIPTION)],
	[`/channels/${CHANNEL_ID}`]: [named],
	[LEVEL_PATH]: [read, ...saves],
});

/** The list of bells on the settings page, signed in, while the API answers from `routes`. */
const mountList = async (routes: Routes, defaultLevel?: BellLevel): Promise<MountedWithSession> =>
	mountWithSession(routes, { path: '/settings/notifications' }, () => mount(ChannelBells, { props: { defaultLevel } }));

/** The viewer's one subscription, its channel answered by `answers`, on a page whose default is `defaultLevel`. */
const mountBells = async (answers: ChannelAnswers = {}, defaultLevel?: BellLevel): Promise<MountedWithSession> =>
	mountList(routesFor(answers), defaultLevel);

/** Chooses `value` for the channel, then saves it. */
const choose = async (wrapper: VueWrapper, value: string): Promise<void> => {
	await wrapper.get('select').setValue(value);
	await submitForm(wrapper);
};

const chosen = (wrapper: VueWrapper): string => wrapper.get<HTMLSelectElement>('select').element.value;

describe('channel bells, naming each channel', () => {
	it('name each channel as its subscription describes it, without looking it up', async () => {
		const { wrapper, sent } = await mountList({
			...routesFor({}),
			'/users/me/subscriptions': [listing({ ...SUBSCRIPTION, channel: listedChannel() })],
		});

		expect(wrapper.get('select').attributes('aria-label')).toBe('Notifications from Cold Water Club');
		expect(wrapper.get('.avatar').attributes('src')).toBe(listedChannel().avatarUrl);
		expect(sent()).not.toContain(`GET /channels/${CHANNEL_ID}`);
	});

	it('look each channel up when the list could not describe them', async () => {
		const { wrapper, sent } = await mountBells();

		expect(sent()).toContain(`GET /channels/${CHANNEL_ID}`);
		expect(wrapper.get('.name').text()).toBe('Cold Water Club');
		expect(wrapper.get('img').attributes('src')).toBe(channel().avatarUrl);
		expect(wrapper.get('select').attributes('aria-label')).toBe('Notifications from Cold Water Club');
	});
});

describe('channel bells', () => {
	it('start each channel at the level set for it', async () => {
		const { wrapper } = await mountBells({ read: [HTTP_OK, { channelId: CHANNEL_ID, level: 'personalised' }] });

		expect(chosen(wrapper)).toBe('personalised');
		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});

	it('start a channel with no level of its own at the default, saying which that is', async () => {
		const { wrapper } = await mountBells({}, 'all');

		expect(chosen(wrapper)).toBe('default');
		expect(wrapper.get('option[value="default"]').text()).toBe('Your default (Every new video)');
	});

	it("set a channel's level, and say so", async () => {
		const { wrapper, sent, sentBodies } = await mountBells({ saves: [SET_ALL] });
		await choose(wrapper, 'all');

		expect(sent()).toContain(`PUT ${LEVEL_PATH}`);
		await expect(sentBodies()).resolves.toStrictEqual([{ level: 'all' }]);
		expect(wrapper.get('[role="status"]').text()).toBe('Saved.');
	});

	it('hand a channel back to the default', async () => {
		const { wrapper, sent } = await mountBells({ read: SET_ALL, saves: [[HTTP_NO_CONTENT]] });
		await choose(wrapper, 'default');
		expect(sent()).toContain(`DELETE ${LEVEL_PATH}`);
	});

	it('ask nothing for the placeholder', async () => {
		const { wrapper, sent } = await mountBells();
		await choose(wrapper, '');
		expect(sent()).not.toContain(`DELETE ${LEVEL_PATH}`);
	});
});

describe('channel bells, saving', () => {
	it('save only when asked, not as the choice changes', async () => {
		const { wrapper, sent } = await mountBells({ saves: [SET_ALL] });
		await wrapper.get('select').setValue('none');
		await wrapper.get('select').setValue('all');
		await flushPromises();

		expect(sent()).not.toContain(`PUT ${LEVEL_PATH}`);
	});

	it('stop saying "Saved." once the choice changes', async () => {
		const { wrapper } = await mountBells({ saves: [SET_ALL] });
		await choose(wrapper, 'all');
		await wrapper.get('select').setValue('none');

		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});

	it('say nothing of an answer for a choice since changed', async () => {
		const { wrapper } = await mountBells({ saves: [SET_ALL] });
		await wrapper.get('select').setValue('all');
		await wrapper.get('form').trigger('submit');
		await wrapper.get('select').setValue('none');
		await flushPromises();

		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});

	it("keep what the viewer chose before the channel's level arrived", async () => {
		const reading = Promise.withResolvers<Response>();
		const { fetch } = stubRoutes(routesFor({}));
		const api = holdingApi(readsLevel, reading.promise, fetch);
		const { plugins } = await sessionAt('/settings/notifications', true);
		const wrapper = mount(ChannelBells, { global: { plugins: [...plugins, api] } });
		await flushPromises();
		await wrapper.get('select').setValue('none');
		reading.resolve(Response.json({ channelId: CHANNEL_ID, level: 'all' }));
		await flushPromises();

		expect(chosen(wrapper)).toBe('none');
	});
});

describe('channel bells, when something fails', () => {
	it.each([
		['the API could not save it', [UNAVAILABLE], 'That could not be saved. Try again in a moment.'],
		['it never reached the API', [], 'That could not be saved. Check your connection and try again.'],
	] as const)('say why a level could not be saved (%s)', async (_case, saves, said) => {
		const { wrapper } = await mountBells({ saves });
		await choose(wrapper, 'none');
		expect(wrapper.get('[role="alert"]').text()).toBe(said);
	});

	it.each([
		['the API could not read it', UNAVAILABLE],
		['a gateway in front of the API knew no such path', [HTTP_NOT_FOUND, '404 page not found'] as const],
	])("say a channel's level could not be read (%s), and still offer every level", async (_case, read) => {
		const { wrapper } = await mountBells({ read });

		expect(chosen(wrapper)).toBe('');
		expect(wrapper.get('form p.secondary').text()).toBe("Its level couldn't be loaded.");
		expect(wrapper.findAll('option:not([disabled])')).toHaveLength(4);
	});

	it('name a channel that could not be loaded plainly, and still offer its levels', async () => {
		const { wrapper } = await mountBells({ named: UNAVAILABLE });

		expect(wrapper.get('.name').text()).toBe('A channel you subscribe to');
		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.find('select').exists()).toBe(true);
	});

	it('say when there are no subscriptions', async () => {
		const { wrapper } = await mountList({ '/users/me/subscriptions': [listing()] });
		expect(wrapper.text()).toContain("You don't subscribe to any channels yet.");
	});
});
