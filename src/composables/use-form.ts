import { type Ref, shallowRef } from 'vue';

import { fieldErrors, isNotFound } from '@/api/api-error';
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
 * A check of the request a form is about to send, run before it goes, so a request the API would refuse outright (a
 * title of nothing but spaces, say) is said against its fields rather than failing as a whole. The request is its text
 * fields by name, unless the form sends more than text (lists, say).
 */
export interface RequestCheck<Field extends string, Request = Readonly<Record<Field, string>>> {
	/** A checker from `@/api/credentials`: it throws a RefusedFieldsError naming the fields at fault. */
	readonly checker: (request: Request, needed: Readonly<Record<Field, string>>) => void;
	/** What each checked field needs, said against it when it falls short. */
	readonly needed: Readonly<Record<Field, string>>;
	/** The checked fields of the request, as the form would send them now. */
	readonly request: () => Request;
}

/**
 * Sends a form with `action`, once at a time, and puts what went wrong into words with `describe`. `describe` may
 * return nothing when it has said so another way, such as against the fields at fault. A `check` runs first, and what
 * it finds is described as a failure would be, with nothing sent.
 */
export const useSubmission = <Field extends string, Request = Readonly<Record<Field, string>>>(
	action: () => Promise<void>,
	describe: (error: unknown) => string | undefined,
	check?: RequestCheck<Field, Request>,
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
			check?.checker(check.request(), check.needed);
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

export interface SavingForm extends Submission {
	/** What the API found wrong with each field, by name. */
	readonly fields: FieldErrors['fields'];
	/** Whether the form was saved the last time it was sent, until it is sent again. */
	readonly saved: Readonly<Ref<boolean>>;
}

/**
 * A form that saves something with `save`, saying its `subject` failed (and why) when no field explains a failure. A
 * `check` of the request runs before it is sent, and says what it finds against the fields.
 */
export const useSavingForm = <Field extends string, Request = Readonly<Record<Field, string>>>(
	subject: string,
	save: () => Promise<void>,
	check?: RequestCheck<Field, Request>,
): SavingForm => {
	const { fields, describe, clear } = useFieldErrors(subject);
	const saved = shallowRef(false);
	const submission = useSubmission(
		async () => {
			clear();
			saved.value = false;
			await save();
			saved.value = true;
		},
		(error: unknown) => {
			// A check that stops the request runs before the save above, so what was saved last time is taken back here.
			saved.value = false;
			return describe(error);
		},
		check,
	);
	return { ...submission, fields, saved };
};

/**
 * Sends `send`, a request to delete or remove something: already gone (from another tab, say) is what was asked for, so
 * a 404 counts as done.
 */
export const unlessGone = async (send: () => Promise<unknown>): Promise<void> => {
	try {
		await send();
	} catch (error) {
		if (!isNotFound(error)) {
			throw error;
		}
	}
};

export interface Deletion extends Submission {
	/** Whether the viewer is being asked to confirm. */
	readonly asking: Ref<boolean>;
}

/**
 * Deletes something with `remove` once the viewer confirms it, then stops asking; when it could not be deleted, says
 * what `describe` makes of the error.
 */
export const useDeletion = (describe: (error: unknown) => string, remove: () => Promise<void>): Deletion => {
	const asking = shallowRef(false);
	const submission = useSubmission(async () => {
		await remove();
		asking.value = false;
	}, describe);
	return { ...submission, asking };
};
