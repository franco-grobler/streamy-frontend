import { type Ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';

import { isForbidden } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import { type FieldErrors, type Submission, useFieldErrors, useSubmission } from '@/composables/use-form';
import { useNotice } from '@/composables/use-notice';
import { ACCOUNT_FIELDS } from '@/lib/fields';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

/** The field the account's password is typed in, as the API names it in the request body. */
const PASSWORD = ACCOUNT_FIELDS.currentPassword.name;

export interface AccountDeletion extends Submission {
	/** Whether the viewer is being asked to confirm. Once they keep the account, the password is forgotten. */
	readonly asking: Ref<boolean>;
	/** The account's password, which confirms the deletion: a signed-in session alone is not enough. */
	readonly password: Ref<string>;
	/** What is wrong with each field, by name: the password, when it is missing or not the account's. */
	readonly fields: FieldErrors['fields'];
}

/**
 * Takes the viewer home and signs them out, for an account that is going: the API accepts the deletion and finishes it
 * later.
 */
const useLeaving = (): (() => Promise<void>) => {
	const session = useSession();
	const router = useRouter();
	const notice = useNotice();
	return async () => {
		// Home first: a session ending on this page, which needs an account, would send the viewer to sign in instead.
		try {
			await router.replace({ name: RouteName.Home });
		} finally {
			session.signOut();
			// Said where they land, so no one unsure whether it went through signs in again while it is erased.
			notice.value = 'Your account is being deleted. This can take a few minutes.';
		}
	};
};

/** Deleting the viewer's own account, once they confirm it with its password. */
export const useAccountDeletion = (): AccountDeletion => {
	const api = useApi();
	const leave = useLeaving();
	const asking = shallowRef(false);
	const password = shallowRef('');
	const { fields, against, describe, clear } = useFieldErrors('Your account could not be deleted');

	watch(asking, (open: boolean) => {
		if (!open) {
			password.value = '';
			clear();
		}
	});

	/*
	 * A 403 is the password not being the account's: the session is fine (that would be a 401), so it is said against the
	 * field, for the viewer to type it again.
	 */
	const report = (error: unknown): string | undefined => {
		if (isForbidden(error)) {
			against(PASSWORD, "That password isn't right.");
			return undefined;
		}
		return describe(error);
	};

	const submission = useSubmission(async () => {
		clear();
		// The confirm button is outside the field's form, so the browser's own check of a required field never runs.
		if (password.value === '') {
			against(PASSWORD, 'Enter your password.');
			return;
		}
		await api.authentication.deleteAccount({ password: password.value });
		await leave();
	}, report);
	return { ...submission, asking, password, fields };
};
