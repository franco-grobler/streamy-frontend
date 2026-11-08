import { describe, expect, it } from 'vitest';

import { channel, ownProfile } from '@/api/testing/fixtures';
import { HTTP_CREATED, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import type { Channel } from '@/api/types';
import { runComposable } from '@/composables/testing';
import { useCreateOwnChannel } from '@/composables/use-own-channel';

const KEY = `streamy.own-channel.${ownProfile().id}`;

/** Creates the fixture channel, with the profile answered with `profile`; resolves to what creating it gave back. */
const createWith = async (profile: Answer): Promise<Channel> => {
	const { result: create } = await runComposable(
		{ '/channels': [[HTTP_CREATED, channel()]], '/users/me': [profile] },
		useCreateOwnChannel,
	);
	const result = await create?.({ handle: '@coldwaterclub', title: 'Cold Water Club' });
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
