import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Router } from 'vue-router';

import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import { type Answer, paramsOf } from '@/api/testing/stub-fetch';
import SearchBox from '@/components/SearchBox.vue';
import { routerAt } from '@/router/testing';

const PAUSE_MS = 200;
const SUGGESTIONS: Answer = [HTTP_OK, { items: ['night swim', 'night swimming in winter', 'nightjar'] }];

interface Box {
	readonly wrapper: VueWrapper;
	readonly router: Router;
	/** What each request for suggestions asked about, as `q | limit`. */
	readonly asked: () => readonly string[];
	/** Types `text` into the box, and lets the pause pass and the suggestions arrive. */
	readonly typeAndPause: (text: string) => Promise<void>;
	/** Presses `key` in the box. */
	readonly press: (key: string) => Promise<void>;
	/** Submits the form, and resolves to where the app went. */
	readonly submit: () => Promise<string>;
	/** Whether the box says its list is open. */
	readonly expanded: () => string | undefined;
}

/**
 * The search box on the app's router at a results page (so a search needs no page loaded), with suggestions answered
 * with `answers` in turn, on a fake clock for the pause.
 */
const mountBox = async (...answers: readonly Answer[]): Promise<Box> => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	onTestFinished(() => {
		vi.useRealTimers();
	});
	const router = await routerAt('/search?q=rye');
	const { wrapper, sentRequests } = await mountWithApi({ '/search/suggest': answers }, () =>
		mount(SearchBox, { global: { plugins: [router] }, attachTo: document.body }),
	);
	const input = wrapper.get('input');
	return {
		wrapper,
		router,
		asked: () => paramsOf(sentRequests(), ['q', 'limit']),
		typeAndPause: async (text) => {
			await input.setValue(text);
			await vi.advanceTimersByTimeAsync(PAUSE_MS);
			await flushPromises();
		},
		press: async (key) => {
			await input.trigger('keydown', { key });
		},
		submit: async () => {
			await wrapper.get('form').trigger('submit');
			await flushPromises();
			return router.currentRoute.value.fullPath;
		},
		expanded: () => input.attributes('aria-expanded'),
	};
};

/** The box with the suggestions for "ni" showing. */
const opened = async (...more: readonly Answer[]): Promise<Box> => {
	const box = await mountBox(SUGGESTIONS, ...more);
	await box.typeAndPause('ni');
	return box;
};

const optionsOf = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('[role="option"]').map((option) => option.text());

describe('search box', () => {
	it('is a search form whose box is a combobox, collapsed until it has suggestions', async () => {
		const { wrapper } = await mountBox();

		expect(wrapper.get('form').attributes('role')).toBe('search');
		expect(wrapper.get('input').attributes()).toMatchObject({
			role: 'combobox',
			'aria-label': 'Search videos',
			'aria-autocomplete': 'list',
			'aria-expanded': 'false',
			'aria-controls': 'search-suggestions',
		});
		expect(wrapper.get('button[type="submit"]').attributes('aria-label')).toBe('Search');
	});

	it('asks for at most 8 suggestions once typing pauses, and lists them', async () => {
		const { wrapper, asked, expanded } = await opened();

		expect(asked()).toStrictEqual(['ni | 8']);
		expect(optionsOf(wrapper)).toStrictEqual(['night swim', 'night swimming in winter', 'nightjar']);
		expect(expanded()).toBe('true');
	});

	it('asks only once typing pauses, about what is typed by then', async () => {
		const { wrapper, asked, typeAndPause } = await mountBox(SUGGESTIONS);
		await wrapper.get('input').setValue('ni');
		await vi.advanceTimersByTimeAsync(PAUSE_MS - 1);
		expect(asked()).toStrictEqual([]);

		await typeAndPause('nig');
		expect(asked()).toStrictEqual(['nig | 8']);
	});

	it('asks nothing for fewer than two letters, and closes the list', async () => {
		const { asked, typeAndPause, expanded } = await opened();
		await typeAndPause('n');

		expect(asked()).toStrictEqual(['ni | 8']);
		expect(expanded()).toBe('false');
	});

	it('shows nothing when suggestions cannot be loaded', async () => {
		const { wrapper, typeAndPause } = await mountBox(UNAVAILABLE);
		await typeAndPause('ni');
		expect(optionsOf(wrapper)).toStrictEqual([]);
	});
});

describe('search box suggestions, by keyboard', () => {
	it('move the highlight with the arrow keys, wrapping past either end', async () => {
		const { wrapper, press } = await opened();
		const input = wrapper.get('input');

		await press('ArrowUp');
		expect(input.attributes('aria-activedescendant')).toBe('search-suggestions-2');
		await press('ArrowDown');
		expect(input.attributes('aria-activedescendant')).toBe('search-suggestions-0');
		expect(wrapper.get('#search-suggestions-0').attributes('aria-selected')).toBe('true');
	});

	it('do nothing for the arrow keys while there are none', async () => {
		const { wrapper, press } = await mountBox();
		await press('ArrowDown');
		expect(wrapper.get('input').attributes('aria-activedescendant')).toBeUndefined();
	});

	it('search for the highlighted one on Enter', async () => {
		const { press, submit, expanded } = await opened();
		await press('ArrowDown');
		await press('ArrowDown');

		await expect(submit()).resolves.toBe('/search?q=night+swimming+in+winter');
		expect(expanded()).toBe('false');
	});
});

describe('search box suggestions, closing', () => {
	it('close on Escape, and when the box loses focus', async () => {
		const { wrapper, press, typeAndPause, expanded } = await opened(SUGGESTIONS);
		await press('Escape');
		expect(expanded()).toBe('false');

		await typeAndPause('nig');
		await wrapper.get('input').trigger('blur');
		expect(expanded()).toBe('false');
	});

	it('that arrive after the list was closed are dropped', async () => {
		const { wrapper, press } = await mountBox(SUGGESTIONS);
		await wrapper.get('input').setValue('ni');
		// The request goes out, and Escape closes the list before its answer arrives.
		vi.advanceTimersByTime(PAUSE_MS);
		await press('Escape');
		await flushPromises();
		expect(optionsOf(wrapper)).toStrictEqual([]);
	});

	it('search for the one clicked, keeping focus in the box', async () => {
		const { wrapper, router } = await opened();
		wrapper.get<HTMLInputElement>('input').element.focus();
		const option = wrapper.get('#search-suggestions-2');
		await option.trigger('mousedown');
		expect(document.activeElement).toBe(wrapper.get('input').element);

		await option.trigger('click');
		await flushPromises();
		expect(router.currentRoute.value.fullPath).toBe('/search?q=nightjar');
	});
});

describe('search box searches', () => {
	it('for what was typed, trimmed, when nothing is highlighted', async () => {
		const { wrapper, submit } = await mountBox();
		await wrapper.get('input').setValue('  rye bread ');
		await expect(submit()).resolves.toBe('/search?q=rye+bread');
	});

	it('keeping the kind of result chosen on a results page', async () => {
		const { wrapper, router, submit } = await mountBox();
		await router.push('/search?q=rye&type=channel');
		await wrapper.get('input').setValue('cold water');
		await expect(submit()).resolves.toBe('/search?q=cold+water&type=channel');
	});

	it('for every kind from anywhere but a results page', async () => {
		const { wrapper, router, submit } = await mountBox();
		await router.push('/?type=channel');
		await wrapper.get('input').setValue('cold water');
		await expect(submit()).resolves.toBe('/search?q=cold+water');
	});

	it('for nothing when the box is empty', async () => {
		const { wrapper, submit } = await mountBox();
		await wrapper.get('input').setValue('   ');
		await expect(submit()).resolves.toBe('/search?q=rye');
	});

	it('show the search on its results page, and nothing anywhere else', async () => {
		const { wrapper, router } = await mountBox();
		expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('rye');

		await router.push('/');
		await flushPromises();
		expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('');
	});
});
