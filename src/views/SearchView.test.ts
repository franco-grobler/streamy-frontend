import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { HTTP_OK } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import App from '@/App.vue';
import { routerAt } from '@/router/testing';

/** A page of results: a video for each of `titles`, followed by another page when `nextCursor` is given. */
const results = (titles: readonly string[], nextCursor?: string): Answer => [
	HTTP_OK,
	{
		items: titles.map((title, index) => ({
			type: 'video',
			video: { id: `6f1c2a9e-3b4d-4c5e-8f60-71829300000${String(index)}`, title },
		})),
		nextCursor,
	},
];

interface Visited {
	readonly wrapper: VueWrapper;
	/** The search each request for results asked: its q, type and cursor. */
	readonly searches: () => readonly string[];
}

/** The app at `path`, with the search API answering `answers` in turn. */
const visit = async (path: string, ...answers: readonly Answer[]): Promise<Visited> => {
	const router = await routerAt(path);
	const { wrapper, sentRequests } = await mountWithApi({ '/search': answers }, () =>
		mount(App, { global: { plugins: [router] } }),
	);
	return {
		wrapper,
		searches: () =>
			sentRequests().map((request) => {
				const query = new URL(request.url).searchParams;
				return [query.get('q'), query.get('type'), query.get('cursor')].join(' | ');
			}),
	};
};

const titlesOf = (wrapper: VueWrapper): readonly string[] => wrapper.findAll('main h2').map((title) => title.text());

describe('search page', () => {
	it('searches videos for the trimmed query in the address', async () => {
		const { wrapper, searches } = await visit('/search?q=%20night%20swim%20', results(['Night swim']));

		expect(wrapper.get('main h1').text()).toBe('Results for “night swim”');
		expect(searches()).toStrictEqual(['night swim | video | ']);
		expect(titlesOf(wrapper)).toStrictEqual(['Night swim']);
	});

	it('offers more results a page at a time', async () => {
		const { wrapper, searches } = await visit('/search?q=rye', results(['Rye'], 'page-2'), results(['Rye, again']));
		await wrapper.get('button.more').trigger('click');
		await flushPromises();

		expect(searches()).toStrictEqual(['rye | video | ', 'rye | video | page-2']);
	});

	it('says when nothing matches', async () => {
		const { wrapper } = await visit('/search?q=xyzzy', results([]));
		expect(wrapper.get('main h1 + p').text()).toBe('No videos match “xyzzy”. Check the spelling, or try fewer words.');
	});

	it('titles the document after the search', async () => {
		await visit('/search?q=night%20swim', results(['Night swim']));
		expect(document.title).toBe('night swim – Search · Streamy');
	});
});

describe('search page without a search', () => {
	it.each([
		['no q', '/search'],
		['an empty q', '/search?q=%20'],
		['a repeated q', '/search?q=rye&q=sourdough'],
	])('asks for one, for %s, and searches for nothing', async (_case, path) => {
		const { wrapper, searches } = await visit(path);

		expect(wrapper.get('main h1').text()).toBe('Search');
		expect(wrapper.get('main p').text()).toBe('Search for a video with the box at the top of the page.');
		expect(searches()).toStrictEqual([]);
		expect(document.title).toBe('Search · Streamy');
	});
});
