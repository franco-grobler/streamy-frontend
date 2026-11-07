<script setup lang="ts">
import { RouterLink } from 'vue-router';

import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useNewAccount } from '@/composables/use-new-account';
import { ACCOUNT_FIELDS } from '@/lib/fields';
import { RouteName } from '@/router/routes';

const { next } = defineProps<{
	/** Where to go once the account is made and signed in to, a path within the app; the home page when there is none. */
	next?: string | undefined;
}>();

const { displayName, username, password, fields, pending, problem, submit } = useNewAccount(() => next);
</script>

<template>
	<section class="create-account" aria-labelledby="create-account-title">
		<h1 id="create-account-title">Create an account</h1>
		<SubmitForm
			label="Create account"
			busy-label="Creating your account…"
			:pending="pending"
			:problem="problem"
			@submit="submit"
		>
			<TextField
				v-model="displayName"
				label="Name"
				hint="Shown with what you post."
				:input="ACCOUNT_FIELDS.displayName"
				:errors="fields['displayName']"
			/>
			<TextField
				v-model="username"
				label="Username"
				hint="What you sign in with."
				:input="ACCOUNT_FIELDS.username"
				:errors="fields['username']"
			/>
			<TextField
				v-model="password"
				label="Password"
				hint="At least 12 characters."
				:input="ACCOUNT_FIELDS.newPassword"
				:errors="fields['password']"
			/>
		</SubmitForm>
		<p>
			Already have an account?
			<RouterLink :to="{ name: RouteName.SignIn, query: next === undefined ? {} : { next } }">Sign in</RouterLink>
		</p>
	</section>
</template>

<style scoped>
.create-account {
	max-inline-size: var(--form-max-inline);
}
</style>
