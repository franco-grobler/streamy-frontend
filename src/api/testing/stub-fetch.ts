import { vi } from 'vitest';

/** One response the stub gives: its status and JSON body. */
export type Answer = readonly [status: number, body: unknown];

/** A fetch for tests, and the requests it has been sent. */
export interface FetchStub {
	readonly fetch: typeof fetch;
	readonly sentRequests: () => readonly Request[];
}

/** A fetch that answers each request with the next of `answers`, in order. */
export const stubFetch = (...answers: readonly Answer[]): FetchStub => {
	const fetchStub = vi.fn<typeof fetch>();
	for (const [status, body] of answers) {
		fetchStub.mockResolvedValueOnce(Response.json(body, { status }));
	}
	const sentRequests = (): readonly Request[] => {
		const requests: Request[] = [];
		for (const [input] of fetchStub.mock.calls) {
			requests.push(new Request(input));
		}
		return requests;
	};
	return { fetch: fetchStub, sentRequests };
};
