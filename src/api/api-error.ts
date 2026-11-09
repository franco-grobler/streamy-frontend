import { z } from 'zod';

import { HTTP_CONFLICT, HTTP_FORBIDDEN, HTTP_NOT_FOUND, HTTP_UNAUTHORIZED } from '@/api/http-status';
import { RefusedFieldsError } from '@/api/refused-fields-error';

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

/** A check that an error is the API answering with `status`. */
const answered =
	(status: number) =>
	(error: unknown): error is ApiError =>
		error instanceof ApiError && error.status === status;

/** Whether `error` is the API answering that there is no such thing, or none the caller may see. */
export const isNotFound = answered(HTTP_NOT_FOUND);

/**
 * The problem document (RFC 9457) the API answers a failure with: its `type`, such as `not_found`, and for some the
 * kind of thing it concerns. Something in front of the API, such as a gateway or a route it doesn't serve, answers in
 * plain text instead.
 */
const PROBLEM = z.object({ type: z.string(), resource: z.string().optional() });

/** The problem document `error` carries when it is the API's answer in one; none for any other body or error. */
const problemOf = (error: unknown): z.infer<typeof PROBLEM> | undefined =>
	error instanceof ApiError ? PROBLEM.safeParse(error.body).data : undefined;

/**
 * Whether `error` is the API's own answer that there is no such thing: a 404 carrying its problem document of type
 * `not_found`, which names `resource` when one is asked about, such as no `subscription`. Without one, any such answer
 * will do, such as no channel for a viewer who has yet to create theirs. A 404 from in front of the API carries no
 * problem document, so it is never this.
 */
export const isNoSuch = (error: unknown, resource?: string): boolean => {
	const problem = problemOf(error);
	return (
		isNotFound(error) && problem?.type === 'not_found' && (resource === undefined || problem.resource === resource)
	);
};

/** Whether `error` is the API refusing who the caller says they are: a wrong password, or a token it no longer honours. */
export const isUnauthorized = answered(HTTP_UNAUTHORIZED);

/** Whether `error` is the API refusing what the caller may not do, such as commenting where comments are off. */
export const isForbidden = answered(HTTP_FORBIDDEN);

/** Whether `error` is the API refusing a request that clashes with what exists, such as a username already taken. */
export const isConflict = answered(HTTP_CONFLICT);

/**
 * Whether `error` is the API refusing to show a video because it is age-restricted and restricted mode hides it from
 * the viewer: a 403 carrying its problem document of type `age_restricted`. Restricted mode applies when it is on in
 * their preferences, or when the API could not check whether it is.
 */
export const isAgeRestricted = (error: unknown): boolean =>
	isForbidden(error) && problemOf(error)?.type === 'age_restricted';

/** The body of an API error that names the fields at fault: `{ message, fields: { username: ['…'] } }`. */
const MESSAGES = z.array(z.string());
const FIELD_ERRORS = z.object({ fields: z.record(z.string(), MESSAGES) });

/**
 * What is wrong with each field of a request, by field name, as the API said or as a check before asking it found; none
 * when nothing named a field.
 */
export const fieldErrors = (error: unknown): Readonly<Record<string, readonly string[]>> => {
	if (error instanceof RefusedFieldsError) {
		return error.fields;
	}
	if (!(error instanceof ApiError)) {
		return {};
	}
	const parsed = FIELD_ERRORS.safeParse(error.body);
	return parsed.success ? parsed.data.fields : {};
};
