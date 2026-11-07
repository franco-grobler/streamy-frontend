import { describe, expect, it } from 'vitest';

import { browserTokenStore } from '@/session/token-store';

const STORAGE_KEY = 'streamy.refresh-token';

/** Where the token is: in session storage for the tab, in local storage when remembered. */
const shelves = (): readonly string[] => [
	sessionStorage.getItem(STORAGE_KEY) ?? 'none',
	localStorage.getItem(STORAGE_KEY) ?? 'none',
];

const refuse = (): never => {
	throw new DOMException('The operation is insecure.', 'SecurityError');
};

/** Storage that refuses every use, as some private windows do. */
const REFUSING: Pick<Storage, 'getItem' | 'removeItem' | 'setItem'> = {
	getItem: refuse,
	setItem: refuse,
	removeItem: refuse,
};

describe(browserTokenStore, () => {
	it('keeps a token for the tab, unless it is to be remembered', () => {
		const store = browserTokenStore();
		store.keep('for-the-tab', false);
		expect(shelves()).toStrictEqual(['for-the-tab', 'none']);

		store.keep('remembered', true);
		expect(shelves()).toStrictEqual(['none', 'remembered']);
		expect(store.read()).toBe('remembered');
	});

	it('replaces a token where it is kept', () => {
		const store = browserTokenStore();
		store.keep('remembered', true);
		store.replace('renewed');
		expect(localStorage.getItem(STORAGE_KEY)).toBe('renewed');

		store.keep('for-the-tab', false);
		store.replace('renewed-for-the-tab');
		expect(store.read()).toBe('renewed-for-the-tab');
	});

	it('forgets the token wherever it is kept', () => {
		const store = browserTokenStore();
		store.keep('remembered', true);
		store.clear();
		expect(store.read()).toBeUndefined();
	});

	it('keeps nothing, and reads nothing, where storage is refused', () => {
		const store = browserTokenStore(REFUSING, REFUSING);
		store.keep('refused', true);
		store.replace('refused-again');
		store.clear();
		expect(store.read()).toBeUndefined();
	});
});
