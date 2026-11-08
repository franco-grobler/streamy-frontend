import { onAbortWhile } from '@/lib/abort-while';
import { isExpiredUrl } from '@/lib/part-refused-error';

/** Where to send one part of an upload, until its pre-signed URL expires. */
export interface PartUrl {
	readonly partNumber: number;
	readonly url: string;
	readonly expiresAt: string;
}

/** A part that has landed in storage, and the ETag storage gave it: completing the upload names every one. */
export interface LandedPart {
	readonly partNumber: number;
	readonly etag: string;
}

/** The API calls an upload makes, for the session it belongs to. */
export interface UploadCalls {
	/** Fresh pre-signed URLs for the parts named: URLs expire, and a session may not hand out every one at once. */
	readonly requestParts: (partNumbers: readonly number[]) => Promise<readonly PartUrl[]>;
	/** Finishes the upload with every part, which hands the file to encoding. */
	readonly complete: (parts: readonly LandedPart[]) => Promise<void>;
}

/** One part to send: where, its bytes, how to say how many have gone, and what stops it. */
export interface PartToPut {
	readonly url: string;
	readonly body: Blob;
	readonly onProgress: (sentBytes: number) => void;
	readonly signal: Readonly<AbortSignal>;
}

/** Sends one part's bytes to its URL; resolves to the ETag storage gave the part. */
export type PutPart = (part: PartToPut) => Promise<string>;

/** A file to upload against a session: its parts' size, the URLs known so far, and the parts already landed. */
export interface UploadPlan {
	readonly file: Blob;
	readonly partSizeBytes: number;
	readonly urls: readonly PartUrl[];
	/** Parts that landed before, when an upload is resumed. */
	readonly landed: readonly LandedPart[];
}

export interface UploadOptions {
	/** How a part is sent: straight to storage, in the app. */
	readonly putPart: PutPart;
	/** How much of the file has gone, from 0 to 1. */
	readonly onProgress: (share: number) => void;
	/** Stops the upload; it then rejects with the signal's reason. */
	readonly signal: Readonly<AbortSignal>;
	/** How many parts are sent at once. */
	readonly concurrency?: number;
	/** The time, for telling whether a URL will outlive its part. */
	readonly now?: () => number;
	/** How long to wait before retrying a part, for its `attempt` (1 for the first retry): backoff with jitter by default. */
	readonly retryWait?: (attempt: number) => number;
}

const DEFAULT_CONCURRENCY = 3;
/** A URL this close to expiring is renewed before its part is sent: a large part takes a while to go. */
const EXPIRY_MARGIN_MS = 60_000;
/** How many times a part is sent before the upload gives up: once, and four retries. */
const ATTEMPTS = 5;
/** The wait before the first retry: each one after waits about twice as long (1, 2, 4 and 8 seconds). */
const RETRY_BASE_MS = 1000;

/**
 * The wait before retry `attempt`: doubling from a second, and somewhere between half and all of that, so parts that
 * failed together (one dropped connection) don't all try again at the same moment.
 */
const backoff = (attempt: number): number => RETRY_BASE_MS * 2 ** (attempt - 1) * ((1 + Math.random()) / 2);

/** Waits `ms`, unless `signal` stops it first, with its reason. */
const pause = async (ms: number, signal: Readonly<AbortSignal>): Promise<void> => {
	const { promise, resolve, reject } = Promise.withResolvers<undefined>();
	const timer = setTimeout(resolve, ms);
	void onAbortWhile(signal, promise, () => {
		clearTimeout(timer);
		reject(signal.reason);
	});
	return promise;
};

const partCount = ({ file, partSizeBytes }: UploadPlan): number => Math.max(1, Math.ceil(file.size / partSizeBytes));

const bytesOf = (plan: UploadPlan, partNumber: number): Blob =>
	plan.file.slice((partNumber - 1) * plan.partSizeBytes, partNumber * plan.partSizeBytes);

const byPartNumber = (first: LandedPart, second: LandedPart): number => first.partNumber - second.partNumber;

/** One upload under way: its parts' URLs, what has landed, what is left to send, and how much of each part has gone. */
class MultipartUpload {
	readonly #plan: UploadPlan;

	readonly #calls: UploadCalls;

	readonly #options: UploadOptions;

	readonly #urls: Map<number, PartUrl>;

	readonly #landed: Map<number, string>;

	/** How many bytes of each part have gone. */
	readonly #sent: Map<number, number>;

	/** The parts still to send, taken one at a time by each of the parts being sent at once. */
	readonly #queue: number[];

	/** Stops every part under way: when the caller stops the upload, or when one part fails for good. */
	readonly #stop = new AbortController();

	public constructor(plan: UploadPlan, calls: UploadCalls, options: UploadOptions) {
		this.#plan = plan;
		this.#calls = calls;
		this.#options = options;
		this.#urls = new Map(plan.urls.map((url) => [url.partNumber, url] as const));
		this.#landed = new Map(plan.landed.map(({ partNumber, etag }) => [partNumber, etag] as const));
		this.#sent = new Map(plan.landed.map(({ partNumber }) => [partNumber, bytesOf(plan, partNumber).size] as const));
		this.#queue = Array.from({ length: partCount(plan) }, (_part, index) => index + 1).filter(
			(partNumber) => !this.#landed.has(partNumber),
		);
	}

	/** Sends every part that has not landed, a few at a time, then completes the upload. */
	public async run(): Promise<readonly LandedPart[]> {
		const { signal } = this.#options;
		const follow = (): void => {
			this.#stop.abort(signal.reason);
		};
		signal.addEventListener('abort', follow, { once: true });
		try {
			signal.throwIfAborted();
			return await this.#sendAll();
		} finally {
			signal.removeEventListener('abort', follow);
		}
	}

	async #sendAll(): Promise<readonly LandedPart[]> {
		await this.#renew(this.#queue.filter((partNumber) => !this.#fresh(partNumber)));
		this.#report();
		const workers = Math.min(this.#options.concurrency ?? DEFAULT_CONCURRENCY, this.#queue.length);
		await Promise.all(Array.from({ length: workers }, async () => this.#worker()));
		const parts: LandedPart[] = [];
		for (const [partNumber, etag] of this.#landed) {
			parts.push({ partNumber, etag });
		}
		parts.sort(byPartNumber);
		await this.#calls.complete(parts);
		return parts;
	}

	/** A worker whose part failing for good stops the others at once: the upload has failed, nothing more is sent. */
	async #worker(): Promise<void> {
		try {
			await this.#work();
		} catch (error) {
			this.#stop.abort(error);
			throw error;
		}
	}

	/** Takes parts from the queue one after another, until there are none left. */
	async #work(): Promise<void> {
		const partNumber = this.#queue.shift();
		if (partNumber === undefined) {
			return;
		}
		await this.#send(partNumber);
		await this.#work();
	}

	/**
	 * Sends one part, `attempt` being how many times it has been tried. A failure is tried again after a growing wait, up
	 * to ATTEMPTS in all, unless the upload was stopped; the part's URL is renewed only when storage turned it away as
	 * expired, or it is about to expire, as a dropped connection leaves the URL good.
	 */
	async #send(partNumber: number, attempt = 1): Promise<void> {
		const { signal } = this.#stop;
		signal.throwIfAborted();
		try {
			const etag = await this.#options.putPart({
				url: this.#urlOf(partNumber),
				body: bytesOf(this.#plan, partNumber),
				onProgress: (sentBytes) => {
					this.#sent.set(partNumber, sentBytes);
					this.#report();
				},
				signal,
			});
			this.#landed.set(partNumber, etag);
		} catch (error) {
			if (attempt >= ATTEMPTS || signal.aborted) {
				throw error;
			}
			await this.#retry(partNumber, attempt, error);
		}
	}

	/** Sends part `partNumber` again after its `attempt` failed with `error`, once the wait for that attempt is up. */
	async #retry(partNumber: number, attempt: number, error: unknown): Promise<void> {
		await pause((this.#options.retryWait ?? backoff)(attempt), this.#stop.signal);
		if (isExpiredUrl(error) || !this.#fresh(partNumber)) {
			await this.#renew([partNumber]);
		}
		await this.#send(partNumber, attempt + 1);
	}

	#urlOf(partNumber: number): string {
		const url = this.#urls.get(partNumber);
		if (url === undefined) {
			throw new Error(`The upload has no URL for part ${String(partNumber)}.`);
		}
		return url.url;
	}

	/** Whether part `partNumber` has a URL that will outlive sending it. */
	#fresh(partNumber: number): boolean {
		const url = this.#urls.get(partNumber);
		const now = this.#options.now?.() ?? Date.now();
		return url !== undefined && Date.parse(url.expiresAt) - now > EXPIRY_MARGIN_MS;
	}

	async #renew(partNumbers: readonly number[]): Promise<void> {
		if (partNumbers.length === 0) {
			return;
		}
		for (const url of await this.#calls.requestParts(partNumbers)) {
			this.#urls.set(url.partNumber, url);
		}
	}

	#report(): void {
		let sent = 0;
		for (const bytes of this.#sent.values()) {
			sent += bytes;
		}
		this.#options.onProgress(this.#plan.file.size === 0 ? 1 : sent / this.#plan.file.size);
	}
}

/**
 * Uploads `plan.file` straight to storage, in parts, as an upload session laid out: the parts that have not landed go a
 * few at a time, each to its pre-signed URL, and the upload is then completed with every part's ETag. A URL about to
 * expire is renewed first; a part that fails is tried again a few times, after a growing wait, and one that fails for
 * good stops the whole upload. Resolves to the parts, in order. The parts that landed stay in the upload session (its
 * `receivedParts`), which a resumed upload starts from.
 */
export const uploadFile = async (
	plan: UploadPlan,
	calls: UploadCalls,
	options: UploadOptions,
): Promise<readonly LandedPart[]> => new MultipartUpload(plan, calls, options).run();
