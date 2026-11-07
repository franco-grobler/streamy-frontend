import { type Ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { fieldErrors, isConflict } from '@/api/api-error';
import { type AccountField, checkRegistrable, RefusedAccountError } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import { failureMessage, NEXT_PAGE_FAILED, type Submission, useSubmission } from '@/composables/use-submission';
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

type Fields = Readonly<Record<string, readonly string[]>>;

/** What is wrong with each field, by name: as found before asking the API, or as it answered. */
const fieldsAtFault = (error: unknown): Fields =>
	error instanceof RefusedAccountError
		? Object.fromEntries(error.fields.map((field) => [field, [NEEDED[field]]]))
		: fieldErrors(error);

export interface NewAccount extends Submission {
	readonly displayName: Ref<string>;
	readonly username: Ref<string>;
	readonly password: Ref<string>;
	/** What is wrong with each field, by name. */
	readonly fields: Readonly<Ref<Fields>>;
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
	const fields = shallowRef<Fields>({});

	/** What went wrong, said where it applies. Once signed in to the new account, it was the next page that failed. */
	const report = (error: unknown): string | undefined => {
		if (session.signedIn.value) {
			return NEXT_PAGE_FAILED;
		}
		if (isConflict(error)) {
			fields.value = { username: [TAKEN] };
			return undefined;
		}
		fields.value = fieldsAtFault(error);
		return Object.keys(fields.value).length > 0
			? 'Some details need changing.'
			: failureMessage('Your account could not be created', error);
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
		fields.value = {};
		const account = {
			displayName: form.displayName.value.trim(),
			username: form.username.value.trim(),
			password: form.password.value,
		};
		checkRegistrable(account);
		await api.users.register(account);
		await signInAndCarryOn(account.username, account.password);
	}, report);
	return { ...form, fields, ...submission };
};
