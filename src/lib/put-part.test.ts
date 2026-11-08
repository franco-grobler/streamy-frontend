import { describe, expect, it, vi } from 'vitest';

import { HTTP_FORBIDDEN, HTTP_OK } from '@/api/testing/http';
import { putPart } from '@/lib/put-part';

const URL = 'https://storage.test/upload/part-1';
const BODY = new Blob(['0123456789']);

/** A stand-in for XMLHttpRequest: what was sent, and a way to answer as storage would. */
class FakeRequest {
	public static latest: FakeRequest | undefined;

	public method = '';

	public url = '';

	public status = 0;

	public sent: unknown;

	public readonly upload = new EventTarget();

	readonly #events = new EventTarget();

	readonly #headers = new Map<string, string>();

	public open(method: string, url: string): void {
		this.method = method;
		this.url = url;
	}

	public addEventListener(type: string, listener: () => void): void {
		this.#events.addEventListener(type, listener);
	}

	public getResponseHeader(name: string): string | null {
		// oxlint-disable-next-line unicorn/no-null -- XMLHttpRequest gives null for a missing header, so its stand-in does too.
		return this.#headers.get(name) ?? null;
	}

	public send(body: unknown): void {
		this.sent = body;
		FakeRequest.latest = this;
	}

	public abort(): void {
		this.#events.dispatchEvent(new Event('abort'));
	}

	/** Answers with `status`, and with `etag` as the ETag header when given. */
	public answer(status: number, etag?: string): void {
		this.status = status;
		if (etag !== undefined) {
			this.#headers.set('ETag', etag);
		}
		this.#events.dispatchEvent(new Event('load'));
	}

	/** Fails as a request does when the connection drops. */
	public fail(): void {
		this.#events.dispatchEvent(new Event('error'));
	}
}

/** Sends the part through the stand-in, and gives back the request it made. */
const send = (
	onProgress: (sentBytes: number) => void = vi.fn<(sentBytes: number) => void>(),
	signal: Readonly<AbortSignal> = new AbortController().signal,
): { readonly sending: Promise<string>; readonly request: FakeRequest | undefined } => {
	vi.stubGlobal('XMLHttpRequest', FakeRequest);
	const sending = putPart({ url: URL, body: BODY, onProgress, signal });
	return { sending, request: FakeRequest.latest };
};

describe(putPart, () => {
	it('sends the part’s bytes with PUT, and resolves to the ETag storage gave it', async () => {
		const { sending, request } = send();
		request?.answer(HTTP_OK, '"9a0b1c"');

		await expect(sending).resolves.toBe('"9a0b1c"');
		expect(request).toMatchObject({ method: 'PUT', url: URL, sent: BODY });
	});

	it('says how much of the part has gone', () => {
		const onProgress = vi.fn<(sentBytes: number) => void>();
		const { request } = send(onProgress);
		request?.upload.dispatchEvent(Object.assign(new Event('progress'), { loaded: 4 }));
		expect(onProgress).toHaveBeenCalledWith(4);
	});

	it.each([
		['storage turned away, with its status', HTTP_FORBIDDEN, 'Storage refused the part, with status 403.'],
		['whose ETag storage does not expose', HTTP_OK, 'it must expose the ETag header to this site'],
	])('rejects a part %s', async (_case, status, message) => {
		const { sending, request } = send();
		request?.answer(status);
		await expect(sending).rejects.toThrow(message);
	});

	it('rejects a part that could not be sent', async () => {
		const { sending, request } = send();
		request?.fail();
		await expect(sending).rejects.toThrow('The part could not be sent.');
	});

	it('stops sending once aborted, with the reason it was', async () => {
		const controller = new AbortController();
		const { sending } = send(undefined, controller.signal);
		controller.abort();
		await expect(sending).rejects.toBe(controller.signal.reason);
	});
});

describe('putPart, once the part is no longer under way', () => {
	it.each([
		[
			'has gone',
			(request?: Readonly<FakeRequest>): void => {
				request?.answer(HTTP_OK, '"9a0b1c"');
			},
		],
		[
			'could not be sent',
			(request?: Readonly<FakeRequest>): void => {
				request?.fail();
			},
		],
	])('stops listening for the upload being stopped once the part %s', async (_case, settle) => {
		const controller = new AbortController();
		const { sending, request } = send(undefined, controller.signal);
		settle(request);
		await sending.catch(() => 'settled');
		const abort = vi.spyOn(FakeRequest.prototype, 'abort');
		controller.abort();
		expect(abort).not.toHaveBeenCalled();
	});
});
