import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel } from '@/api/testing/fixtures';
import { HTTP_NO_CONTENT, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { MountedWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import ChannelBells from '@/components/ChannelBells.vue';
import { submitForm } from '@/components/testing';
import { mountWithSession } from '@/session/testing';

const CHANNEL_ID = channel().id;
const LEVEL_PATH = `/channels/${CHANNEL_ID}/notification-subscription`;
const SUBSCRIPTION = {
	id: '1d2e3f40-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
	channelId: CHANNEL_ID,
	subscribedAt: '2026-09-01T09:00:00Z',
};

/** The viewer's subscriptions, one channel answered by `channelAnswer`, with its level answered by `levelAnswers`. */
const mountBells = async (
	channelAnswer: Answer = [HTTP_OK, channel()],
	...levelAnswers: readonly Answer[]
): Promise<MountedWithApi> => {
	const routes: Routes = {
		'/users/me/subscriptions': [[HTTP_OK, { items: [SUBSCRIPTION] }]],
		[`/channels/${CHANNEL_ID}`]: [channelAnswer],
		[LEVEL_PATH]: levelAnswers,
	};
	return mountWithSession(routes, { path: '/settings/notifications' }, () => mount(ChannelBells));
};

/** Chooses `value` for the channel, then saves it. */
const choose = async (wrapper: VueWrapper, value: string): Promise<void> => {
	await wrapper.get('select').setValue(value);
	await submitForm(wrapper);
};

const SET_ALL: Answer = [HTTP_OK, { channelId: CHANNEL_ID, level: 'all' }];

describe('channel bells', () => {
	it('list each channel subscribed to, by name, with nothing chosen yet', async () => {
		const { wrapper } = await mountBells();

		expect(wrapper.get('.name').text()).toBe('Cold Water Club');
		expect(wrapper.get('img').attributes('src')).toBe(channel().avatarUrl);
		expect(wrapper.get('select').attributes('aria-label')).toBe('Notifications from Cold Water Club');
		expect(wrapper.get<HTMLSelectElement>('select').element.value).toBe('');
	});

	it("set a channel's level, and say so", async () => {
		const { wrapper, sent, sentBodies } = await mountBells(undefined, SET_ALL);
		await choose(wrapper, 'all');

		expect(sent()).toContain(`PUT ${LEVEL_PATH}`);
		await expect(sentBodies()).resolves.toStrictEqual([{ level: 'all' }]);
		expect(wrapper.get('[role="status"]').text()).toBe('Saved.');
	});

	it('hand a channel back to the default', async () => {
		const { wrapper, sent } = await mountBells(undefined, [HTTP_NO_CONTENT]);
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
		const { wrapper, sent } = await mountBells(undefined, SET_ALL);
		await wrapper.get('select').setValue('none');
		await wrapper.get('select').setValue('all');
		await flushPromises();

		expect(sent()).not.toContain(`PUT ${LEVEL_PATH}`);
	});

	it('stop saying "Saved." once the choice changes', async () => {
		const { wrapper } = await mountBells(undefined, SET_ALL);
		await choose(wrapper, 'all');
		await wrapper.get('select').setValue('none');

		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});

	it('say nothing of an answer for a choice since changed', async () => {
		const { wrapper } = await mountBells(undefined, SET_ALL);
		await wrapper.get('select').setValue('all');
		await wrapper.get('form').trigger('submit');
		await wrapper.get('select').setValue('none');
		await flushPromises();

		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});
});

describe('channel bells, when something fails', () => {
	it.each([
		['the API could not save it', [UNAVAILABLE], 'That could not be saved. Try again in a moment.'],
		['it never reached the API', [], 'That could not be saved. Check your connection and try again.'],
	] as const)('say why a level could not be saved (%s)', async (_case, answers, said) => {
		const { wrapper } = await mountBells(undefined, ...answers);
		await choose(wrapper, 'none');
		expect(wrapper.get('[role="alert"]').text()).toBe(said);
	});

	it('name a channel that could not be loaded plainly, and still offer its levels', async () => {
		const { wrapper } = await mountBells(UNAVAILABLE);

		expect(wrapper.get('.name').text()).toBe('A channel you subscribe to');
		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.find('select').exists()).toBe(true);
	});

	it('say when there are no subscriptions', async () => {
		const { wrapper } = await mountWithSession(
			{ '/users/me/subscriptions': [[HTTP_OK, { items: [] }]] },
			{ path: '/settings/notifications' },
			() => mount(ChannelBells),
		);
		expect(wrapper.text()).toContain("You don't subscribe to any channels yet.");
	});
});
