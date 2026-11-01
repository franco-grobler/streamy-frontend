import { describe, expect, it } from 'vitest';
import { createMemoryHistory } from 'vue-router';

import { createAppRouter, documentTitle } from '@/router';
import { RouteName } from '@/router/routes';

describe(documentTitle, () => {
	it('puts the page title before the app name', () => {
		expect(documentTitle('Home')).toBe('Home · Streamy');
	});

	it('is the app name alone for a route without a title', () => {
		expect(documentTitle()).toBe('Streamy');
	});
});

describe(createAppRouter, () => {
	it('resolves the root path to the home route', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/');
		expect(router.currentRoute.value.name).toBe(RouteName.Home);
	});

	it('resolves an unknown path to the not-found route', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/no/such/page');
		expect(router.currentRoute.value.name).toBe(RouteName.NotFound);
	});

	it('titles the document after the route it navigated to', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/no/such/page');
		expect(document.title).toBe('Page not found · Streamy');
	});

	it('uses the browser history by default', () => {
		const router = createAppRouter();
		expect(router.options.history.base).toBe('');
	});
});
