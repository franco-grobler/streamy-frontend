import { HTTP_FORBIDDEN } from '@/api/http-status';

/** A part storage turned away: its pre-signed URL expired, or the request was refused. */
export class PartRefusedError extends Error {
	public readonly status: number;

	public constructor(status: number) {
		super(`Storage refused the part, with status ${String(status)}.`);
		this.name = 'PartRefusedError';
		this.status = status;
	}
}

/** Whether storage turned a part away as it does once a pre-signed URL has expired: with a 403. */
export const isExpiredUrl = (error: unknown): boolean =>
	error instanceof PartRefusedError && error.status === HTTP_FORBIDDEN;
