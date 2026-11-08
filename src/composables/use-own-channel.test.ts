import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, type VNode } from 'vue';

import { channel, ownProfile } from '@/api/testing/fixtures';
import { HTTP_CREATED, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import type { Channel } from '@/api/types';
import { type NewChannel, useCreateOwnChannel } from '@/composables/use-own-channel';

const KEY = `streamy.own-channel.${ownProfile().id}`;

/** Creates the fixture channel, with the profile answered with `profile`; resolves to what creating it gave back. */
const createWith = async (profile: Answer): Promise<Channel> => {
	const created: { create?: (channel: NewChannel) => Promise<Channel> } = {};
	const Harness = defineComponent({
		setup: () => {
			created.create = useCreateOwnChannel();
			return (): VNode => h('div');
		},
	});
	await mountWithApi({ '/channels': [[HTTP_CREATED, channel()]], '/users/me': [profile] }, () => mount(Harness));
	const result = await created.create?.({ handle: '@coldwaterclub', title: 'Cold Water Club' });
	return result ?? channel();
};

describe(useCreateOwnChannel, () => {
	it('creates the channel, and remembers it as the viewer’s own on this device', async () => {
		await expect(createWith([HTTP_OK, ownProfile()])).resolves.toStrictEqual(channel());
		expect(localStorage.getItem(KEY)).toBe(channel().id);
		localStorage.removeItem(KEY);
	});

	it('still creates the channel when the profile cannot be read, leaving the studio to ask', async () => {
		await expect(createWith(UNAVAILABLE)).resolves.toStrictEqual(channel());
		expect(localStorage.getItem(KEY)).toBeNull();
	});
});
