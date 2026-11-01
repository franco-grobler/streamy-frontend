import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory } from 'vue-router';

import App from '@/App.vue';
import { createAppRouter } from '@/router';

const mountAt = async (path: string): Promise<ReturnType<typeof mount>> => {
	const router = createAppRouter(createMemoryHistory());
	await router.push(path);
	const wrapper = mount(App, { global: { plugins: [router] } });
	await flushPromises();
	return wrapper;
};

describe('app shell', () => {
	it('renders the home page at the root', async () => {
		const wrapper = await mountAt('/');
		expect(wrapper.get('h1').text()).toBe('Streamy');
	});

	it('renders the not-found page, linking home, for an unknown path', async () => {
		const wrapper = await mountAt('/missing');
		expect(wrapper.get('h1').text()).toBe('Page not found');
		expect(wrapper.get('a').attributes('href')).toBe('/');
	});
});
