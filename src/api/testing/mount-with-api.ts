import { config, flushPromises, type VueWrapper } from '@vue/test-utils';

import { stubApi } from '@/api/testing/stub-api';
import type { Routes } from '@/api/testing/stub-fetch';

export interface MountedWithApi {
	readonly wrapper: VueWrapper;
	readonly sentRequests: () => readonly Request[];
	/** Every request sent, as `METHOD /path`. */
	readonly sent: () => readonly string[];
	/** The JSON body of each request that sent one, in order; a GET sends none. */
	readonly sentBodies: () => Promise<readonly unknown[]>;
}

const bodyOf = async (request: Request): Promise<unknown> => {
	const body: unknown = await request.json();
	return body;
};

/**
 * Mounts a component, with `mounting`, while the API answers from `routes`, and lets the requests it makes settle. The
 * API plugin is installed for that one mount, so no other test sees its answers.
 */
export const mountWithApi = async (routes: Routes, mounting: () => VueWrapper): Promise<MountedWithApi> => {
	const { plugin, sentRequests } = stubApi(routes);
	config.global.plugins.push(plugin);
	try {
		const wrapper = mounting();
		await flushPromises();
		return {
			wrapper,
			sentRequests,
			sent: () => sentRequests().map((request) => `${request.method} ${new URL(request.url).pathname}`),
			sentBodies: async () =>
				Promise.all(
					sentRequests()
						.filter((request) => request.body !== null)
						.map(async (request) => bodyOf(request)),
				),
		};
	} finally {
		config.global.plugins.pop();
	}
};
