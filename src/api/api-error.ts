import { HTTP_NOT_FOUND } from '@/api/http-status';

/** A response the API answered with a non-2xx status, carrying the status and the body it sent. */
export class ApiError<TBody = unknown> extends Error {
	public readonly status: number;

	public readonly body: TBody;

	public constructor(status: number, body: TBody) {
		super(`The Streamy API answered with status ${String(status)}.`);
		this.name = 'ApiError';
		this.status = status;
		this.body = body;
	}
}

/** Whether `error` is the API saying there is no such thing, or that the caller may not know it exists. */
export const isNotFound = (error: unknown): boolean => error instanceof ApiError && error.status === HTTP_NOT_FOUND;
