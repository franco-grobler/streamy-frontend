import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/api-error';
import { RefusedFieldsError } from '@/api/refused-fields-error';
import { HTTP_UNAVAILABLE } from '@/api/testing/http';
import { failureMessage, type RequestCheck, useSubmission } from '@/composables/use-form';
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

/** A check of a title, which refuses one of nothing but spaces, as a checker built with checkAgainst would. */
const titleCheck = (title: string): RequestCheck<'title'> => ({
	checker: (request, needed) => {
		if (request.title.trim() === '') {
			throw new RefusedFieldsError({ title: [needed.title] });
		}
	},
	needed: { title: 'Enter a title.' },
	request: () => ({ title }),
});

describe('useSubmission, checking the request first', () => {
	it('sends nothing the API would refuse, and describes what the check found', async () => {
		const action = vi.fn<() => Promise<void>>().mockResolvedValue();
		const say = vi.fn<(error: unknown) => string>().mockReturnValue('Some details need changing.');
		const { problem, submit } = useSubmission(action, say, titleCheck('   '));
		await submit();

		expect(action).not.toHaveBeenCalled();
		expect(say.mock.lastCall?.[0]).toStrictEqual(new RefusedFieldsError({ title: ['Enter a title.'] }));
		expect(problem.value).toBe('Some details need changing.');
	});

	it('sends a request the check passes', async () => {
		const action = vi.fn<() => Promise<void>>().mockResolvedValue();
		const { problem, submit } = useSubmission(action, () => 'Failed.', titleCheck('Sea swim'));
		await submit();

		expect(action).toHaveBeenCalledOnce();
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
