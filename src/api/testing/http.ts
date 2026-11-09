import { HTTP_FORBIDDEN, HTTP_NOT_FOUND, HTTP_OK, HTTP_UNAVAILABLE } from '@/api/http-status';
import type { Answer } from '@/api/testing/stub-fetch';

/* Tests answer with the app's own statuses. */
export {
	HTTP_ACCEPTED,
	HTTP_BAD_REQUEST,
	HTTP_CONFLICT,
	HTTP_CREATED,
	HTTP_FORBIDDEN,
	HTTP_NO_CONTENT,
	HTTP_NOT_FOUND,
	HTTP_OK,
	HTTP_UNAUTHORIZED,
	HTTP_UNAVAILABLE,
	HTTP_UNPROCESSABLE,
} from '@/api/http-status';

/** The problem document the API answers a 404 with, as its handlers word it; `detail` says what was not found. */
export const NOT_FOUND_PROBLEM = { type: 'not_found', title: 'Not found', status: HTTP_NOT_FOUND } as const;

/** The answer of an API that is down for a moment. */
export const UNAVAILABLE: Answer = [HTTP_UNAVAILABLE, { message: 'Try again later.' }];

/** The API refusing a video that restricted mode hides from the viewer, as its problem document says it. */
export const AGE_RESTRICTED: Answer = [
	HTTP_FORBIDDEN,
	{
		type: 'age_restricted',
		title: 'Age-restricted video',
		status: HTTP_FORBIDDEN,
		detail: 'video is age-restricted, and restricted mode applies to this viewer',
	},
];

/** The API's own answer that there is no such thing, its problem document saying what in `detail`. */
export const notFoundProblem = (detail: string): Answer => [
	HTTP_NOT_FOUND,
	{ type: 'not_found', title: 'Not Found', status: HTTP_NOT_FOUND, detail },
];

/** A list the API answers with: `items`, one page of them. */
export const listing = (...items: readonly unknown[]): Answer => [HTTP_OK, { items }];

/** The period the analytics reports in tests cover, as the API echoes it back. */
export const REPORT_PERIOD = { from: '2026-10-07', to: '2026-11-03', granularity: 'day' } as const;

/** An analytics report on `subject` (its channel or video id) over REPORT_PERIOD, with `more` in it. */
export const reportAnswer = (
	subject: Readonly<Record<string, string>>,
	more: Readonly<Record<string, unknown>> = {},
): Answer => [HTTP_OK, { ...subject, period: REPORT_PERIOD, ...more }];
