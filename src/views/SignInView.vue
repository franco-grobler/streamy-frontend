<script setup lang="ts">
import { shallowRef } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { isUnauthorized } from '@/api/api-error';
import { couldBeCredentials } from '@/api/credentials';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { failureMessage, nextPageFailed, useSubmission } from '@/composables/use-form';
import { ACCOUNT_FIELDS } from '@/lib/fields';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

const { next } = defineProps<{
	/** Where to go once signed in, a path within the app; the home page when there is none. */
	next?: string | undefined;
}>();

const session = useSession();
const router = useRouter();

const username = shallowRef('');
const password = shallowRef('');
const remember = shallowRef(false);

/** Credentials the API would not even check (a password shorter than it allows), which match no account either. */
class UncheckableCredentialsError extends Error {
	public constructor() {
		super('The API would not check these credentials.');
		this.name = 'UncheckableCredentialsError';
	}
}

/**
 * Why sending the form failed. Once signed in, it was the next page that failed to load. Before that, the API answers a
 * wrong username and a wrong password alike, so the message names neither.
 */
const messageFor = (error: unknown): string => {
	if (session.signedIn.value) {
		return nextPageFailed("You're signed in");
	}
	if (error instanceof UncheckableCredentialsError || isUnauthorized(error)) {
		return "That username and password don't match an account.";
	}
	return failureMessage('Signing in failed', error);
};

const { pending, problem, submit } = useSubmission(async () => {
	const name = username.value.trim();
	if (!couldBeCredentials(name, password.value)) {
		throw new UncheckableCredentialsError();
	}
	await session.signIn(name, password.value, remember.value);
	// Still part of sending the form, so it stays busy while the next page loads: the viewer is on their way.
	await router.replace(next ?? { name: RouteName.Home });
}, messageFor);
</script>

<template>
	<section class="sign-in" aria-labelledby="sign-in-title">
		<h1 id="sign-in-title">Sign in</h1>
		<SubmitForm label="Sign in" busy-label="Signing in…" :pending="pending" :problem="problem" @submit="submit">
			<TextField v-model="username" label="Username" :input="ACCOUNT_FIELDS.username" />
			<TextField v-model="password" label="Password" :input="ACCOUNT_FIELDS.currentPassword" />
			<label class="check">
				<input v-model="remember" type="checkbox" name="remember" />
				Keep me signed in on this device
			</label>
		</SubmitForm>
		<p>
			New to Streamy?
			<RouterLink :to="{ name: RouteName.CreateAccount, query: next === undefined ? {} : { next } }">
				Create an account
			</RouterLink>
		</p>
	</section>
</template>

<style scoped>
.sign-in {
	max-inline-size: var(--form-max-inline);
}

.check {
	display: flex;
	align-items: center;
	gap: var(--space-2);
}
</style>
