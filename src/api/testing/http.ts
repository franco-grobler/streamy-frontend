import type { Answer } from '@/api/testing/stub-fetch';

/* The statuses tests answer with, by name. */
export const HTTP_OK = 200;
export const HTTP_CREATED = 201;
export const HTTP_NO_CONTENT = 204;
export const HTTP_FORBIDDEN = 403;
export const HTTP_NOT_FOUND = 404;
export const HTTP_CONFLICT = 409;
export const HTTP_UNAVAILABLE = 503;

/** The answer of an API that is down for a moment. */
export const UNAVAILABLE: Answer = [HTTP_UNAVAILABLE, { message: 'Try again later.' }];
