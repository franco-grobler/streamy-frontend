<script setup lang="ts">
import { shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { ApiError } from '@/api/api-error';
import { couldBeCredentials } from '@/api/credentials';
import { HTTP_UNAUTHORIZED } from '@/api/http-status';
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
const pending = shallowRef(false);
const problem = shallowRef<string>();

/** The API answers a wrong username and a wrong password alike, so the message names neither. */
const NO_MATCH = "That username and password don't match an account.";

/**
 * Why signing in failed. Any answer from the API but a refusal of the credentials means it was reached, so only a
 * request that never arrived (a network error) blames the connection.
 */
const messageFor = (error: unknown): string => {
	if (error instanceof ApiError && error.status === HTTP_UNAUTHORIZED) {
		return NO_MATCH;
	}
	return error instanceof TypeError
		? 'Signing in failed. Check your connection and try again.'
		: 'Signing in failed. Try again in a moment.';
};

/** Once signed in, on to where the viewer was headed. A page that then fails to load is not a failed sign-in. */
const leave = async (): Promise<void> => {
	try {
		await router.replace(next ?? { name: RouteName.Home });
	} catch {
		problem.value = "You're signed in, but the next page didn't load. Reload to try again.";
		pending.value = false;
	}
};

/** Signs in as `name`, saying why when that fails; whether it worked. */
const signedIn = async (name: string): Promise<boolean> => {
	try {
		await session.signIn(name, password.value, remember.value);
		return true;
	} catch (error) {
		problem.value = messageFor(error);
		pending.value = false;
		return false;
	}
};

const signIn = async (): Promise<void> => {
	if (pending.value) {
		return;
	}
	problem.value = undefined;
	const name = username.value.trim();
	// Credentials the API would not even check (a password shorter than it allows) match no account either.
	if (!couldBeCredentials(name, password.value)) {
		problem.value = NO_MATCH;
		return;
	}
	pending.value = true;
	// The form stays busy while the next page loads: the viewer is on their way.
	if (await signedIn(name)) {
		await leave();
	}
};
</script>

<template>
	<section class="sign-in" aria-labelledby="sign-in-title">
		<h1 id="sign-in-title">Sign in</h1>
		<form class="sign-in-form" @submit.prevent="signIn">
			<p v-if="problem" class="problem" role="alert">{{ problem }}</p>
			<label class="label">
				Username
				<input
					v-model="username"
					class="field"
					name="username"
					autocomplete="username"
					autocapitalize="none"
					spellcheck="false"
					required
				/>
			</label>
			<label class="label">
				Password
				<input
					v-model="password"
					class="field"
					type="password"
					name="password"
					autocomplete="current-password"
					required
				/>
			</label>
			<label class="check">
				<input v-model="remember" type="checkbox" name="remember" />
				Keep me signed in on this device
			</label>
			<button type="submit" :aria-disabled="pending">{{ pending ? 'Signing in…' : 'Sign in' }}</button>
		</form>
	</section>
</template>

<style scoped>
.sign-in {
	max-inline-size: var(--form-max-inline);
}

.sign-in-form {
	display: grid;
	gap: var(--space-4);
}

.label {
	display: grid;
	gap: var(--space-1);
	font-weight: var(--weight-semibold);
}

.check {
	display: flex;
	align-items: center;
	gap: var(--space-2);
}

.problem {
	color: var(--color-danger);
	font-weight: var(--weight-semibold);
}

.sign-in-form button {
	justify-self: start;
}
</style>
