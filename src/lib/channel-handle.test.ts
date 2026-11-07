import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/api-error';
import { HTTP_CONFLICT } from '@/api/testing/http';
import { asHandle, channelRefusal } from '@/lib/channel-handle';

describe(asHandle, () => {
	it.each([
		['coldwaterclub', '@coldwaterclub'],
		['@coldwaterclub', '@coldwaterclub'],
		['  @coldwaterclub ', '@coldwaterclub'],
	])('takes %s as %s', (typed, handle) => {
		expect(asHandle(typed)).toBe(handle);
	});
});

describe(channelRefusal, () => {
	it('says why the API refused a handle', () => {
		const error = new ApiError(HTTP_CONFLICT, {
			message: 'the handle @x is unavailable: reserved',
			reason: 'reserved',
		});
		expect(channelRefusal(error)).toBe('reserved');
	});

	it('says a reason it has no words for is another, rather than a second channel', () => {
		const error = new ApiError(HTTP_CONFLICT, { message: 'the handle @x is unavailable', reason: 'trademarked' });
		expect(channelRefusal(error)).toBe('other');
	});

	it('takes a 409 with no reason for a viewer who has a channel already', () => {
		const error = new ApiError(HTTP_CONFLICT, { message: 'you already have a channel' });
		expect(channelRefusal(error)).toBe('second-channel');
	});

	it('says nothing for an error that is not the API’s', () => {
		expect(channelRefusal(new TypeError('Failed to fetch'))).toBeUndefined();
	});
});
