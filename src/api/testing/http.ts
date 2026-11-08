import { HTTP_OK, HTTP_UNAVAILABLE } from '@/api/http-status';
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
} from '@/api/http-status';

/** The answer of an API that is down for a moment. */
export const UNAVAILABLE: Answer = [HTTP_UNAVAILABLE, { message: 'Try again later.' }];

/** A list the API answers with: `items`, one page of them. */
export const listing = (...items: readonly unknown[]): Answer => [HTTP_OK, { items }];
