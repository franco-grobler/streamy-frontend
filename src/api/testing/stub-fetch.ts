import { type Mock, vi } from 'vitest';

/** One response the stub gives: its status and JSON body, or no body at all, as for a 204. */
export type Answer = readonly [status: number, body?: unknown];

/** The answers for each path a stub serves, given in the order it gives them. */
export type Routes = Readonly<Record<string, readonly Answer[]>>;

/** A fetch for tests, and the requests it has been sent. */
export interface FetchStub {
	readonly fetch: typeof fetch;
	readonly sentRequests: () => readonly Request[];
}

/** The response for `answer`: its body as JSON, or no body at all when it has none. */
const responseTo = ([status, ...body]: Answer): Response => {
	if (body.length > 0) {
		return Response.json(body[0], { status });
	}
	// Fetch accepts only a null body for a 204, and no-useless-undefined rules out spelling it undefined.
	// oxlint-disable-next-line unicorn/no-null -- the one body a 204 may have
	return new Response(null, { status });
};

/** Gives `answers` one per call, then fails as fetch does offline, naming `what` it had no answer for. */
const respondWith = (answers: readonly Answer[], what: string): Mock<() => Promise<Response>> => {
	const respond = vi
		.fn<() => Promise<Response>>()
		.mockRejectedValue(new TypeError(`The stubbed fetch has no answer left for ${what}.`));
	for (const answer of answers) {
		respond.mockResolvedValueOnce(responseTo(answer));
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

/**
 * Each request's query parameters `names`, as `value | value`; an absent one is empty. Given a `path`, only the
 * requests sent to exactly that path, in the order they were sent.
 */
export const paramsOf = (requests: readonly Request[], names: readonly string[], path?: string): readonly string[] =>
	requests
		.filter((request) => path === undefined || new URL(request.url).pathname === path)
		.map((request) => {
			const query = new URL(request.url).searchParams;
			return names.map((name) => query.get(name) ?? '').join(' | ');
		});

/** Each of `requests` as `METHOD /path`, to say in a test what was asked of the API. */
export const callsOf = (requests: readonly Request[]): readonly string[] =>
	requests.map((request) => `${request.method} ${new URL(request.url).pathname}`);
