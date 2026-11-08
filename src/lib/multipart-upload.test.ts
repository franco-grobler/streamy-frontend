import { describe, expect, it, type Mock, vi } from 'vitest';

import { HTTP_FORBIDDEN, HTTP_UNAVAILABLE } from '@/api/testing/http';
import { fakeTimeouts } from '@/composables/testing';
import { type PartToPut, type PartUrl, type PutPart, type UploadCalls, uploadFile } from '@/lib/multipart-upload';
import { PartRefusedError } from '@/lib/part-refused-error';

const NOW = Date.parse('2026-11-03T10:00:00Z');
const LATER = '2026-11-03T11:00:00Z';
const SOON = '2026-11-03T10:00:30Z';
const PART_BYTES = 10;
/** 25 bytes: two whole parts and a third of 5. */
const FILE = new Blob(['a'.repeat(25)]);

/** `value`, a tick later, as the network answers. */
const later = async <TValue>(value: TValue): Promise<TValue> => {
	await Promise.resolve();
	return value;
};

const etagOf = (url: string): string => `etag-${url.slice(-1)}`;

/** Storage that turns away part 1 every time, with `failure`, and takes the rest. */
const failingPartOne =
	(failure: Readonly<Error>): PutPart =>
	async ({ url }) =>
		url.endsWith('1') ? Promise.reject(failure) : later(etagOf(url));

const urlFor = (partNumber: number, expiresAt = LATER): PartUrl => ({
	partNumber,
	url: `https://storage.test/upload/part-${String(partNumber)}`,
	expiresAt,
});

interface Upload {
	readonly putPart: Mock<PutPart>;
	readonly requestParts: Mock<UploadCalls['requestParts']>;
	readonly complete: Mock<UploadCalls['complete']>;
	/** How long a part waits to be tried again: not at all, unless a test says otherwise. */
	readonly retryWait: Mock<(attempt: number) => number>;
	readonly progress: number[];
	readonly run: (more?: {
		readonly landed?: readonly number[];
		readonly urls?: readonly PartUrl[];
		readonly concurrency?: number;
		readonly now?: () => number;
	}) => Promise<unknown>;
}

/** The URLs parts were sent to, by their last few characters (`part-1`), in the order the parts went. */
const sentTo = (calls: readonly (readonly [Readonly<PartToPut>])[]): string[] =>
	calls.map(([{ url }]) => url.slice(-6));

/** A part that is never answered: it goes until the upload stops it, and rejects with the reason it was. */
const untilStopped = async ({ signal }: Readonly<PartToPut>): Promise<string> => {
	const { promise, reject } = Promise.withResolvers<string>();
	signal.addEventListener('abort', () => {
		reject(signal.reason);
	});
	return promise;
};

/** An upload of FILE over fakes: storage gives each part `etag-<n>`, and the API fresh URLs for whatever is asked. */
const setUp = (signal: Readonly<AbortSignal> = new AbortController().signal): Upload => {
	const putPart = vi.fn<PutPart>(async ({ url, body, onProgress }: PartToPut) => {
		onProgress(body.size);
		return later(etagOf(url));
	});
	const requestParts = vi.fn<UploadCalls['requestParts']>(async (partNumbers) =>
		later(partNumbers.map((partNumber) => urlFor(partNumber))),
	);
	const complete = vi.fn<UploadCalls['complete']>().mockResolvedValue();
	const retryWait = vi.fn<(attempt: number) => number>().mockReturnValue(0);
	const progress: number[] = [];
	return {
		putPart,
		requestParts,
		complete,
		retryWait,
		progress,
		run: async ({
			landed = [],
			urls = [1, 2, 3].map((partNumber) => urlFor(partNumber)),
			concurrency = 3,
			now = () => NOW,
		} = {}) =>
			uploadFile(
				{
					file: FILE,
					partSizeBytes: PART_BYTES,
					urls,
					landed: landed.map((partNumber) => ({ partNumber, etag: `etag-${String(partNumber)}` })),
				},
				{ requestParts, complete },
				{
					putPart,
					onProgress: (share) => {
						progress.push(share);
					},
					signal,
					concurrency,
					now,
					retryWait,
				},
			),
	};
};

/** Uploads `file` as a single part over `putPart`, its URL good for years, with the API's calls doing nothing. */
const uploadWhole = async (
	file: Readonly<Blob>,
	putPart: PutPart,
	onProgress: (share: number) => void = vi.fn<(share: number) => void>(),
): Promise<unknown> =>
	uploadFile(
		{ file, partSizeBytes: PART_BYTES, urls: [urlFor(1, '2099-01-01T00:00:00Z')], landed: [] },
		{ requestParts: vi.fn<UploadCalls['requestParts']>(), complete: vi.fn<UploadCalls['complete']>() },
		{ putPart, onProgress, signal: new AbortController().signal },
	);

/** What `count` says once each of `steps` (in ms) has passed, one after another. */
const countsAfter = async ([ms, ...rest]: readonly number[], count: () => number): Promise<readonly number[]> => {
	if (ms === undefined) {
		return [];
	}
	await vi.advanceTimersByTimeAsync(ms);
	const counted = count();
	return [counted, ...(await countsAfter(rest, count))];
};

const ALL_PARTS = [
	{ partNumber: 1, etag: 'etag-1' },
	{ partNumber: 2, etag: 'etag-2' },
	{ partNumber: 3, etag: 'etag-3' },
];

describe(uploadFile, () => {
	it('sends each part’s bytes to its URL, then completes with every part, in order', async () => {
		const { putPart, complete, run } = setUp();
		await expect(run()).resolves.toStrictEqual(ALL_PARTS);

		const sent: (readonly [string, number])[] = [];
		for (const [{ url, body }] of putPart.mock.calls) {
			sent.push([url.slice(-6), body.size]);
		}
		expect(sent).toStrictEqual([
			['part-1', 10],
			['part-2', 10],
			['part-3', 5],
		]);
		expect(complete).toHaveBeenCalledWith(ALL_PARTS);
	});

	it('asks for the URLs it lacks, or that are about to expire, before sending', async () => {
		const { requestParts, run } = setUp();
		await run({ urls: [urlFor(1), urlFor(2, SOON)] });
		expect(requestParts).toHaveBeenCalledExactlyOnceWith([2, 3]);
	});

	it('says how much has gone, from nothing to everything', async () => {
		const { progress, run } = setUp();
		await run();
		expect(progress).toStrictEqual([0, 0.4, 0.8, 1]);
	});

	it('resumes, sending only the parts that have not landed', async () => {
		const { putPart, complete, progress, run } = setUp();
		await run({ landed: [1] });

		expect(putPart).toHaveBeenCalledTimes(2);
		expect(progress[0]).toBe(0.4);
		expect(complete).toHaveBeenCalledWith(ALL_PARTS);
	});
});

describe('uploadFile, when a part fails', () => {
	it('sends a part whose URL storage turned away as expired again, with a fresh URL', async () => {
		const { putPart, requestParts, run } = setUp();
		putPart.mockRejectedValueOnce(new PartRefusedError(HTTP_FORBIDDEN));
		await expect(run()).resolves.toStrictEqual(ALL_PARTS);
		expect(requestParts).toHaveBeenCalledExactlyOnceWith([1]);
	});

	it.each([
		['that could not be sent', new TypeError('The part could not be sent.')],
		['storage failed on', new PartRefusedError(HTTP_UNAVAILABLE)],
	])('sends a part %s again, to the same URL', async (_case: string, failure: Readonly<Error>) => {
		const { putPart, requestParts, run } = setUp();
		putPart.mockRejectedValueOnce(failure);
		await expect(run()).resolves.toStrictEqual(ALL_PARTS);
		expect(requestParts).not.toHaveBeenCalled();
		expect(sentTo(putPart.mock.calls).filter((url) => url === 'part-1')).toHaveLength(2);
	});

	it('renews a URL that expired while its part waited to be tried again', async () => {
		const { putPart, requestParts, retryWait, run } = setUp();
		let time = NOW;
		putPart.mockRejectedValueOnce(new TypeError('The part could not be sent.'));
		retryWait.mockImplementationOnce(() => {
			time = Date.parse(LATER);
			return 0;
		});
		await expect(run({ now: () => time })).resolves.toStrictEqual(ALL_PARTS);
		expect(requestParts).toHaveBeenCalledExactlyOnceWith([1]);
	});
});

describe('uploadFile, when a part fails for good', () => {
	it('gives up on a part after five tries, waiting longer before each, without completing', async () => {
		const { putPart, complete, retryWait, run } = setUp();
		const failure = new TypeError('The part could not be sent.');
		putPart.mockImplementation(failingPartOne(failure));
		await expect(run()).rejects.toBe(failure);
		expect(sentTo(putPart.mock.calls).filter((url) => url === 'part-1')).toHaveLength(5);
		expect(retryWait.mock.calls).toStrictEqual([[1], [2], [3], [4]]);
		expect(complete).not.toHaveBeenCalled();
	});

	it('stops the other parts at once when one fails for good, and sends no more', async () => {
		const { putPart, run } = setUp();
		const failure = new TypeError('The part could not be sent.');
		// Part 1 goes first and keeps failing; part 2, second, is under way until the upload stops it.
		putPart.mockRejectedValue(failure).mockRejectedValueOnce(failure).mockImplementationOnce(untilStopped);
		await expect(run({ concurrency: 2 })).rejects.toBe(failure);
		expect(putPart.mock.calls[1]?.[0]).toMatchObject({ url: urlFor(2).url, signal: { reason: failure } });
		expect(sentTo(putPart.mock.calls)).not.toContain('part-3');
	});

	it('stops, without trying again, once aborted', async () => {
		const controller = new AbortController();
		const { putPart, requestParts, run } = setUp(controller.signal);
		putPart.mockImplementationOnce(async ({ url }: PartToPut) => {
			controller.abort();
			return later(etagOf(url));
		});
		await expect(run()).rejects.toThrow('aborted');
		expect(requestParts).not.toHaveBeenCalled();
	});

	it('stops waiting to try a part again once aborted', async () => {
		fakeTimeouts();
		const controller = new AbortController();
		const { putPart, retryWait, run } = setUp(controller.signal);
		putPart.mockRejectedValueOnce(new TypeError('The part could not be sent.'));
		retryWait.mockReturnValue(60_000);
		const running = run();
		await vi.advanceTimersByTimeAsync(1000);
		controller.abort();
		await expect(running).rejects.toThrow('aborted');
		expect(putPart).toHaveBeenCalledTimes(3);
	});
});

describe('uploadFile, at the edges', () => {
	it('says which part the API gave no URL for', async () => {
		const { requestParts, run } = setUp();
		requestParts.mockResolvedValue([]);
		await expect(run({ urls: [] })).rejects.toThrow('The upload has no URL for part 1.');
	});

	it('sends an empty file as one empty part, and says it has all gone', async () => {
		const putPart = vi.fn<PutPart>().mockResolvedValue('etag-1');
		const onProgress = vi.fn<(share: number) => void>();
		await uploadWhole(new Blob([]), putPart, onProgress);
		expect(putPart).toHaveBeenCalledOnce();
		expect(onProgress.mock.calls).toStrictEqual([[1]]);
	});
});

describe('uploadFile, waiting to try a part again', () => {
	it('waits half a second to a second before the first retry, and twice that before the next', async () => {
		fakeTimeouts();
		// The least jitter: half the wait.
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const failure = new TypeError('The part could not be sent.');
		const putPart = vi.fn<PutPart>().mockRejectedValueOnce(failure).mockRejectedValueOnce(failure);
		putPart.mockResolvedValue('etag-1');
		const running = uploadWhole(new Blob(['x']), putPart);

		// Tries at 0, at half a second, and a second after that.
		await expect(countsAfter([499, 1, 999, 1], () => putPart.mock.calls.length)).resolves.toStrictEqual([1, 2, 2, 3]);
		await expect(running).resolves.toStrictEqual([{ partNumber: 1, etag: 'etag-1' }]);
	});
});
