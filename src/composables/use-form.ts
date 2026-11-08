import { type Ref, shallowRef } from 'vue';

import { fieldErrors } from '@/api/api-error';
import { NotYoursError } from '@/lib/not-yours-error';

export interface Submission {
	/** Whether the form is being sent. */
	readonly pending: Readonly<Ref<boolean>>;
	/** What went wrong the last time it was sent, for the viewer; none while it goes well. */
	readonly problem: Readonly<Ref<string | undefined>>;
	/** Sends the form, unless it is already being sent. */
	readonly submit: () => Promise<void>;
}

/**
 * Sends a form with `action`, once at a time, and puts what went wrong into words with `describe`. `describe` may
 * return nothing when it has said so another way, such as against the fields at fault.
 */
export const useSubmission = (
	action: () => Promise<void>,
	describe: (error: unknown) => string | undefined,
): Submission => {
	const pending = shallowRef(false);
	const problem = shallowRef<string>();
	const submit = async (): Promise<void> => {
		if (pending.value) {
			return;
		}
		pending.value = true;
		problem.value = undefined;
		try {
			await action();
		} catch (error) {
			problem.value = describe(error);
		} finally {
			pending.value = false;
		}
	};
	return { pending, problem, submit };
};

/** When what a form did was `done` ("You're signed in") and only the next page failed to load: a reload carries on. */
export const nextPageFailed = (done: string): string => `${done}, but the next page didn't load. Reload to try again.`;

/**
 * Why `failed` (a sentence such as "Signing in failed"), for the viewer. Only a request that never arrived (a network
 * error) blames the connection: any answer from the API means it was reached, so the viewer is asked to try again in a
 * moment instead. A change refused as not the viewer's (NotYoursError) says so.
 */
export const failureMessage = (failed: string, error: unknown): string => {
	if (error instanceof NotYoursError) {
		return `${failed}. ${error.message}`;
	}
	return `${failed}. ${error instanceof TypeError ? 'Check your connection and try again.' : 'Try again in a moment.'}`;
};

export interface FieldErrors {
	/** What is wrong with each field, by name. */
	readonly fields: Readonly<Ref<Readonly<Record<string, readonly string[]>>>>;
	/** Says `message` against `field` alone. */
	readonly against: (field: string, message: string) => void;
	/**
	 * Says what was found wrong against each field named, and sums it up for above the form; when no field was named,
	 * that the form's `subject` failed, and why, as failureMessage puts it.
	 */
	readonly describe: (error: unknown) => string;
	/** Forgets what was said, as a form is sent again. */
	readonly clear: () => void;
}

/** What a form's fields were found to have wrong with them, and how to say it. */
export const useFieldErrors = (subject: string): FieldErrors => {
	const fields = shallowRef<Readonly<Record<string, readonly string[]>>>({});
	return {
		fields,
		against: (field, message) => {
			fields.value = { [field]: [message] };
		},
		describe: (error) => {
			fields.value = fieldErrors(error);
			return Object.keys(fields.value).length > 0 ? 'Some details need changing.' : failureMessage(subject, error);
		},
		clear: () => {
			fields.value = {};
		},
	};
};
