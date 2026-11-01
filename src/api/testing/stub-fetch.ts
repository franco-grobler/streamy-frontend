import { type Mock, vi } from 'vitest';

/** One response the stub gives: its status and JSON body. */
export type Answer = readonly [status: number, body: unknown];

/** The answers for each path a stub serves, given in the order it gives them. */
export type Routes = Readonly<Record<string, readonly Answer[]>>;

/** A fetch for tests, and the requests it has been sent. */
export interface FetchStub {
	readonly fetch: typeof fetch;
	readonly sentRequests: () => readonly Request[];
}

/** Gives `answers` one per call, then fails as fetch does offline, naming `what` it had no answer for. */
const respondWith = (answers: readonly Answer[], what: string): Mock<() => Promise<Response>> => {
	const respond = vi
		.fn<() => Promise<Response>>()
		.mockRejectedValue(new TypeError(`The stubbed fetch has no answer left for ${what}.`));
	for (const [status, body] of answers) {
		respond.mockResolvedValueOnce(Response.json(body, { status }));
	}
	return respond;
};

/** A fetch that hands each request to the responder for its path. */
const answering = (responderFor: (pathname: string) => () => Promise<Response>): FetchStub => {
	// The path is all the stub reads, and it is in the URL, never in fetch's second argument.
	const fetchStub = vi.fn<typeof fetch>(async (input: RequestInfo | URL) =>
		responderFor(new URL(new Request(input).url).pathname)(),
	);
	return {
		fetch: fetchStub,
		sentRequests: () => {
			const requests: Request[] = [];
			for (const [input, init] of fetchStub.mock.calls) {
				requests.push(new Request(input, init));
			}
			return requests;
		},
	};
};

/** A fetch that answers each request with the next of `answers`, in order, whatever it asks for. */
export const stubFetch = (...answers: readonly Answer[]): FetchStub => {
	const respond = respondWith(answers, 'any path');
	return answering(() => respond);
};

/**
 * A fetch that answers each request by its path, with the next of that path's answers. Views send requests in parallel,
 * so their order is not something a test should depend on.
 */
export const stubRoutes = (routes: Routes): FetchStub => {
	const responders = new Map<string, () => Promise<Response>>();
	for (const [path, answers] of Object.entries(routes)) {
		responders.set(path, respondWith(answers, path));
	}
	return answering((pathname) => responders.get(pathname) ?? respondWith([], pathname));
};
