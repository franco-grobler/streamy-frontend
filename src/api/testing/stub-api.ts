import type { Plugin } from 'vue';

import { createApiPlugin } from '@/api/plugin';
import { createStreamyApi } from '@/api/streamy';
import { type Answer, stubFetch } from '@/api/testing/stub-fetch';

/** The API plugin over a stubbed fetch, for mounting views that load data, and the requests they sent. */
export const stubApi = (...answers: readonly Answer[]): { plugin: Plugin; sentRequests: () => readonly Request[] } => {
	const { fetch: fetchStub, sentRequests } = stubFetch(...answers);
	return {
		plugin: createApiPlugin(createStreamyApi({ baseUrl: 'https://api.streamy.test', fetch: fetchStub })),
		sentRequests,
	};
};
