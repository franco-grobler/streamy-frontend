<script setup lang="ts">
import ConfirmDeletion from '@/components/ConfirmDeletion.vue';
import TextField from '@/components/TextField.vue';
import { useAccountDeletion } from '@/composables/use-account-deletion';
import { ACCOUNT_FIELDS } from '@/lib/fields';

/** The account's password, which confirms the deletion: typed as the one browsers fill in for signing in. */
const PASSWORD = ACCOUNT_FIELDS.currentPassword;

const { asking, password, fields, pending, problem, submit } = useAccountDeletion();
</script>

<template>
	<p>Your account and everything in it are erased: your profile, channels, videos, comments, playlists and history.</p>
	<button type="button" class="opener" aria-haspopup="dialog" @click="asking = true">Delete my account…</button>
	<ConfirmDeletion
		v-model:open="asking"
		title="Delete your account?"
		confirm-label="Delete my account"
		:pending="pending"
		:problem="problem"
		@confirm="submit"
	>
		<p>Everything in it is erased, and it cannot be brought back.</p>
		<!-- A form of its one field, so Enter in it confirms as the button does. -->
		<form @submit.prevent="submit">
			<TextField
				v-model="password"
				label="To confirm, enter your password"
				:input="PASSWORD"
				:errors="fields[PASSWORD.name]"
			/>
		</form>
	</ConfirmDeletion>
</template>

<style scoped>
.opener {
	justify-self: start;
}
</style>
