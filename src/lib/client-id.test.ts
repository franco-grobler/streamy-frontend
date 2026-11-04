import { describe, expect, it, vi } from 'vitest';

import { clientId } from '@/lib/client-id';

const STORAGE_KEY = 'streamy.client-id';

describe(clientId, () => {
	it('makes a random id and keeps it in local storage', () => {
		localStorage.removeItem(STORAGE_KEY);
		const id = clientId();

		expect(id).toMatch(/^[0-9a-f]{32}$/u);
		expect(localStorage.getItem(STORAGE_KEY)).toBe(id);
	});

	it('gives back the stored id on later calls, as after a reload', () => {
		localStorage.setItem(STORAGE_KEY, 'kept-from-an-earlier-visit');
		expect(clientId()).toBe('kept-from-an-earlier-visit');
	});

	it('keeps one id for the page load when storage is refused', () => {
		vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
			throw new DOMException('The operation is insecure.', 'SecurityError');
		});
		const first = clientId();

		expect(first).toMatch(/^[0-9a-f]{32}$/u);
		expect(clientId()).toBe(first);
	});
});
