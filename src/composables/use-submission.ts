import { type Ref, shallowRef } from 'vue';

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

/** After signing in, when only the next page failed to load: the viewer is signed in, and a reload carries on. */
export const NEXT_PAGE_FAILED = "You're signed in, but the next page didn't load. Reload to try again.";

/**
 * Why `failed` (a sentence such as "Signing in failed"), for the viewer. Only a request that never arrived (a network
 * error) blames the connection: any answer from the API means it was reached, so the viewer is asked to try again in a
 * moment instead.
 */
export const failureMessage = (failed: string, error: unknown): string =>
	`${failed}. ${error instanceof TypeError ? 'Check your connection and try again.' : 'Try again in a moment.'}`;
