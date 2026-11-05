import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import AppHeader from '@/components/AppHeader.vue';
import { type Routed, routerAt } from '@/router/testing';

/** The header on the app's router, at `path`. */
const mountHeader = async (path: string): Promise<Routed> => {
	const router = await routerAt(path);
	return { wrapper: mount(AppHeader, { global: { plugins: [router] } }), router };
};

/** Types `terms` into the search box and submits it. */
const searchFor = async (wrapper: VueWrapper, terms: string): Promise<void> => {
	await wrapper.get('input').setValue(terms);
	await wrapper.get('form').trigger('submit');
	await flushPromises();
};

describe('header search', () => {
	it('is a labelled search form', async () => {
		const { wrapper } = await mountHeader('/');

		expect(wrapper.get('form').attributes('role')).toBe('search');
		expect(wrapper.get('input').attributes()).toMatchObject({ type: 'search', 'aria-label': 'Search videos' });
		expect(wrapper.get('button[type="submit"]').attributes('aria-label')).toBe('Search');
	});

	it('searches for what was typed, trimmed', async () => {
		const { wrapper, router } = await mountHeader('/');
		await searchFor(wrapper, '  rye bread ');

		// The results page is loaded lazily, so the navigation settles after it arrives.
		await vi.waitFor(() => {
			expect(router.currentRoute.value.fullPath).toBe('/search?q=rye+bread');
		});
	});

	it('does not search for nothing', async () => {
		const { wrapper, router } = await mountHeader('/');
		await searchFor(wrapper, '   ');

		expect(router.currentRoute.value.fullPath).toBe('/');
	});

	it('shows the search on its results page, and is empty anywhere else', async () => {
		const { wrapper, router } = await mountHeader('/search?q=rye');
		expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('rye');

		await router.push('/');
		await flushPromises();
		expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('');
	});
});
