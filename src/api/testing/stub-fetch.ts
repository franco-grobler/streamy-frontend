import { vi } from 'vitest';

/** A fetch for tests, and the requests it has been sent. */
export interface FetchStub {
	readonly fetch: typeof fetch;
	readonly sentRequests: () => readonly Request[];
}

/** A fetch that answers every request with `body` as JSON and `status`. */
export const stubFetch = (status: number, body: unknown): FetchStub => {
	const fetchStub = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body, { status }));
	const sentRequests = (): readonly Request[] => {
		const requests: Request[] = [];
		for (const [input] of fetchStub.mock.calls) {
			requests.push(new Request(input));
		}
		return requests;
	};
	return { fetch: fetchStub, sentRequests };
};
