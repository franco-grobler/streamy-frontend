import { describe, expect, it } from 'vitest';

import {
	ApiError,
	fieldErrors,
	isAgeRestricted,
	isConflict,
	isForbidden,
	isNoSuch,
	isNotFound,
	isUnauthorized,
} from '@/api/api-error';
import {
	HTTP_BAD_REQUEST,
	HTTP_CONFLICT,
	HTTP_FORBIDDEN,
	HTTP_NOT_FOUND,
	HTTP_UNAUTHORIZED,
	HTTP_UNAVAILABLE,
} from '@/api/testing/http';

describe.each([
	{ check: 'isNotFound', is: isNotFound, status: HTTP_NOT_FOUND },
	{ check: 'isUnauthorized', is: isUnauthorized, status: HTTP_UNAUTHORIZED },
	{ check: 'isForbidden', is: isForbidden, status: HTTP_FORBIDDEN },
	{ check: 'isConflict', is: isConflict, status: HTTP_CONFLICT },
] as const)('$check', ({ is, status }) => {
	it('is true for its status from the API', () => {
		expect(is(new ApiError(status, { message: 'No.' }))).toBe(true);
	});

	it('is false for any other status', () => {
		expect(is(new ApiError(HTTP_UNAVAILABLE, { message: 'Try again later.' }))).toBe(false);
	});

	it('is false for a failure that never reached the API', () => {
		expect(is(new TypeError('Failed to fetch'))).toBe(false);
	});
});

/** The problem document the API answers a 404 with, for no such `resource`, or naming none. */
const noSuch = (resource?: string): ApiError =>
	new ApiError(HTTP_NOT_FOUND, {
		type: 'not_found',
		title: 'Not found',
		status: HTTP_NOT_FOUND,
		...(resource === undefined ? {} : { resource }),
	});

/** A 404 from in front of the API, such as a gateway's: plain text, not the API's problem document. */
const plainNotFound = (): Error => new ApiError(HTTP_NOT_FOUND, '404 page not found\n');

describe(isNoSuch, () => {
	it('is true for the API’s 404 that names the resource asked about', () => {
		expect(isNoSuch(noSuch('subscription'), 'subscription')).toBe(true);
	});

	it.each([
		['names a resource', (): Error => noSuch('subscription')],
		['names none, as for a viewer with no channel', (): Error => noSuch()],
	])('is true, with no resource asked about, for the API’s 404 that %s', (_case, error) => {
		expect(isNoSuch(error())).toBe(true);
	});

	it.each([
		['a 404 that names another resource', (): Error => noSuch('channel')],
		['a 404 that names no resource', (): Error => noSuch()],
		['a 404 from in front of the API, without its problem document', plainNotFound],
		['an error that is not the API’s', (): Error => new TypeError('Failed to fetch')],
	])('is false for %s', (_case, error) => {
		expect(isNoSuch(error(), 'subscription')).toBe(false);
	});

	it.each([
		['a 404 from in front of the API, without its problem document', plainNotFound],
		['a 404 problem document of another type', (): Error => new ApiError(HTTP_NOT_FOUND, { type: 'gone' })],
		[
			'a not_found problem document with another status',
			(): Error => new ApiError(HTTP_CONFLICT, { type: 'not_found' }),
		],
		['an error that is not the API’s', (): Error => new TypeError('Failed to fetch')],
	])('is false, with no resource asked about, for %s', (_case, error) => {
		expect(isNoSuch(error())).toBe(false);
	});
});

describe(fieldErrors, () => {
	it('gives the messages the API named for each field', () => {
		const error = new ApiError(HTTP_BAD_REQUEST, {
			message: 'The request body failed validation.',
			fields: { username: ['must be at most 150 characters'] },
		});
		expect(fieldErrors(error)).toStrictEqual({ username: ['must be at most 150 characters'] });
	});

	it.each([
		['an API error that names no field', (): Error => new ApiError(HTTP_BAD_REQUEST, { message: 'No.' })],
		['an error that is not the API’s', (): Error => new TypeError('Failed to fetch')],
	])('gives none for %s', (_case, error) => {
		expect(fieldErrors(error())).toStrictEqual({});
	});
});

describe(isAgeRestricted, () => {
	it('is true for a 403 the API sent as its age_restricted problem document', () => {
		const error = new ApiError(HTTP_FORBIDDEN, {
			type: 'age_restricted',
			title: 'Age-restricted video',
			status: HTTP_FORBIDDEN,
		});
		expect(isAgeRestricted(error)).toBe(true);
	});

	it.each([
		['a 403 problem document of another type', (): Error => new ApiError(HTTP_FORBIDDEN, { type: 'forbidden' })],
		['a 403 that is not a problem document', (): Error => new ApiError(HTTP_FORBIDDEN, 'Forbidden')],
		[
			'an age_restricted problem document with another status',
			(): Error => new ApiError(HTTP_NOT_FOUND, { type: 'age_restricted' }),
		],
		['a failure that never reached the API', (): Error => new TypeError('Failed to fetch')],
	])('is false for %s', (_case, error) => {
		expect(isAgeRestricted(error())).toBe(false);
	});
});
