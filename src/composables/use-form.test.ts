import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/api-error';
import { HTTP_UNAVAILABLE } from '@/api/testing/http';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { NotYoursError } from '@/lib/not-yours-error';

describe(useSubmission, () => {
	it('sends once however often it is asked to while it does, and says it is sending', async () => {
		const sent = Promise.withResolvers<boolean>();
		const action = vi.fn<() => Promise<void>>(async () => {
			await sent.promise;
		});
		const { pending, submit } = useSubmission(action, () => 'Failed.');
		const first = submit();
		const second = submit();

		expect(pending.value).toBe(true);
		sent.resolve(true);
		await Promise.all([first, second]);
		expect(action).toHaveBeenCalledOnce();
		expect(pending.value).toBe(false);
	});

	it('says what went wrong, and forgets it when sent again', async () => {
		const action = vi
			.fn<() => Promise<void>>()
			.mockRejectedValueOnce(new TypeError('Failed to fetch'))
			.mockResolvedValue();
		const { problem, submit } = useSubmission(action, () => 'Offline.');
		await submit();
		expect(problem.value).toBe('Offline.');

		await submit();
		expect(problem.value).toBeUndefined();
	});
});

describe(failureMessage, () => {
	it('blames the connection only for a request that never arrived', () => {
		expect(failureMessage('Signing in failed', new TypeError('Failed to fetch'))).toBe(
			'Signing in failed. Check your connection and try again.',
		);
	});

	it("says when a change was refused as not the viewer's", () => {
		expect(failureMessage('It could not be saved', new NotYoursError())).toBe(
			`It could not be saved. ${new NotYoursError().message}`,
		);
	});

	it.each([
		['an answer from the API', (): Error => new ApiError(HTTP_UNAVAILABLE, {})],
		['anything else', (): Error => new Error('Something unexpected')],
	])('asks to try again in a moment for %s', (_case, error) => {
		expect(failureMessage('Signing in failed', error())).toBe('Signing in failed. Try again in a moment.');
	});
});
