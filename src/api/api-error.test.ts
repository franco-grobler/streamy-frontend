import { describe, expect, it } from 'vitest';

import { ApiError, isNotFound } from '@/api/api-error';
import { HTTP_NOT_FOUND, HTTP_UNAVAILABLE } from '@/api/testing/http';

describe(isNotFound, () => {
	it('is true for a 404 from the API', () => {
		expect(isNotFound(new ApiError(HTTP_NOT_FOUND, { message: 'No such channel.' }))).toBe(true);
	});

	it('is false for any other status', () => {
		expect(isNotFound(new ApiError(HTTP_UNAVAILABLE, { message: 'Try again later.' }))).toBe(false);
	});

	it('is false for a failure that never reached the API', () => {
		expect(isNotFound(new TypeError('Failed to fetch'))).toBe(false);
	});
});
