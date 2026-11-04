import type { Plugin } from 'vue';

import { createApiPlugin } from '@/api/plugin';
import { createStreamyApi } from '@/api/streamy';
import { type Routes, stubRoutes } from '@/api/testing/stub-fetch';

/** The API plugin over a fetch answering from `routes`, for mounting views that load data, and the requests they sent. */
export const stubApi = (routes: Routes = {}): { plugin: Plugin; sentRequests: () => readonly Request[] } => {
	const { fetch: fetchStub, sentRequests } = stubRoutes(routes);
	return {
		plugin: createApiPlugin(createStreamyApi({ baseUrl: 'https://api.streamy.test', fetch: fetchStub })),
		sentRequests,
	};
};
