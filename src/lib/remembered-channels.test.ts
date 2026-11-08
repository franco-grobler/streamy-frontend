import { describe, expect, it, vi } from 'vitest';

import { forgetChannel, rememberChannel, rememberedChannel } from '@/lib/remembered-channels';

const USER = '3d4e5f60-7182-4934-a5b6-c7d8e9f0a1b2';
const CHANNEL = '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e';

const refuse = (): never => {
	throw new DOMException('The operation is insecure.', 'SecurityError');
};

/** Local storage refusing every use, as in some private windows. */
const refuseStorage = (): void => {
	vi.spyOn(localStorage, 'getItem').mockImplementation(refuse);
	vi.spyOn(localStorage, 'setItem').mockImplementation(refuse);
	vi.spyOn(localStorage, 'removeItem').mockImplementation(refuse);
};

describe('remembered channels', () => {
	it('keep a viewer’s channel in local storage', () => {
		rememberChannel(USER, CHANNEL);
		expect(localStorage.getItem(`streamy.own-channel.${USER}`)).toBe(CHANNEL);
		forgetChannel(USER);
	});

	it.each([
		['where local storage is allowed', vi.fn<() => void>()],
		['for the page load, where local storage is refused', refuseStorage],
	])('remember and forget a viewer’s channel %s', (_case, setUp) => {
		setUp();
		rememberChannel(USER, CHANNEL);
		expect(rememberedChannel(USER)).toBe(CHANNEL);

		forgetChannel(USER);
		expect(rememberedChannel(USER)).toBeUndefined();
	});

	it('keep each viewer’s apart', () => {
		rememberChannel(USER, CHANNEL);
		expect(rememberedChannel('someone-else')).toBeUndefined();
		forgetChannel(USER);
	});
});
