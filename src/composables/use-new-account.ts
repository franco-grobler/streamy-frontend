import { type Ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { isConflict } from '@/api/api-error';
import { type AccountField, checkRegistrable } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import {
	type FieldErrors,
	nextPageFailed,
	type Submission,
	useFieldErrors,
	useSubmission,
} from '@/composables/use-form';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

/** What each field the API would refuse outright needs: in practice a name or username of nothing but spaces. */
const NEEDED: Readonly<Record<AccountField, string>> = {
	displayName: 'Enter a name.',
	username: 'Enter a username.',
	password: 'Use at least 12 characters.',
};

/*
 * A username can be taken by the viewer's own new account, made by a request whose answer never arrived; the sign-in
 * link below the form is their way out.
 */
const TAKEN = "That username is taken. If it's yours, sign in below; if not, try another.";

export interface NewAccount extends Submission {
	readonly displayName: Ref<string>;
	readonly username: Ref<string>;
	readonly password: Ref<string>;
	/** What is wrong with each field, by name. */
	readonly fields: FieldErrors['fields'];
}

/**
 * The create-account form: makes the account, signs in to it and carries on to `destination()` (a path within the app),
 * or home. Should signing in to the new account fail, the sign-in page takes over, the account being made.
 */
export const useNewAccount = (destination: () => string | undefined): NewAccount => {
	const api = useApi();
	const session = useSession();
	const router = useRouter();
	const form = { displayName: shallowRef(''), username: shallowRef(''), password: shallowRef('') };
	const { fields, against, describe, clear } = useFieldErrors('Your account could not be created');

	/** What went wrong, said where it applies. Once signed in to the new account, it was the next page that failed. */
	const report = (error: unknown): string | undefined => {
		if (session.signedIn.value) {
			return nextPageFailed("You're signed in");
		}
		if (isConflict(error)) {
			against('username', TAKEN);
			return undefined;
		}
		return describe(error);
	};

	const signInAndCarryOn = async (username: string, password: string): Promise<void> => {
		const to = destination();
		try {
			await session.signIn(username, password, false);
		} catch {
			await router.replace({ name: RouteName.SignIn, query: to === undefined ? {} : { next: to } });
			return;
		}
		await router.replace(to ?? { name: RouteName.Home });
	};

	const submission = useSubmission(async () => {
		clear();
		const account = {
			displayName: form.displayName.value.trim(),
			username: form.username.value.trim(),
			password: form.password.value,
		};
		checkRegistrable(account, NEEDED);
		await api.users.register(account);
		await signInAndCarryOn(account.username, account.password);
	}, report);
	return { ...form, fields, ...submission };
};
