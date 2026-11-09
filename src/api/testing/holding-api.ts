import type { Plugin } from 'vue';

import { createApiPlugin } from '@/api/plugin';
import { createStreamyApi } from '@/api/streamy';

/** A request, as far as a test picks it out: its method and path. */
interface Sent {
	readonly method: string;
	readonly path: string;
}

/**
 * The API, for a test that decides when one kind of request is answered: a request `held` picks waits for `answer`, and
 * any other is answered at once by `others`, such as a stubbed fetch.
 */
export const holdingApi = (
	held: (sent: Sent) => boolean,
	answer: Promise<Response>,
	others: (input: RequestInfo | URL) => Promise<Response> | Response,
): Plugin =>
	createApiPlugin(
		createStreamyApi({
			baseUrl: 'https://api.streamy.test',
			fetch: async (input) => {
				const request = new Request(input);
				return held({ method: request.method, path: new URL(request.url).pathname }) ? answer : others(input);
			},
		}),
	);
