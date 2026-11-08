<script setup lang="ts">
import { shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { useApi } from '@/api/plugin';
import ConfirmDeletion from '@/components/ConfirmDeletion.vue';
import TextField from '@/components/TextField.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';
import { useNotice } from '@/composables/use-notice';
import type { FieldInput } from '@/lib/fields';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

/** What the viewer types to show they mean it: an account takes everything in it, so one press is not enough. */
const CONFIRMATION = 'delete my account';
const CONFIRMATION_FIELD: FieldInput = { name: 'confirmation', autocomplete: 'off', plain: true };

const api = useApi();
const session = useSession();
const router = useRouter();
const notice = useNotice();

/** Whether the viewer is being asked to confirm. */
const asking = shallowRef(false);
const typed = shallowRef('');

const { fields, against, describe, clear } = useFieldErrors('Your account could not be deleted');

// The API accepts the deletion and finishes it later; the account is going, so the viewer is signed out at once.
const { pending, problem, submit } = useSubmission(async () => {
	clear();
	if (typed.value.trim().toLowerCase() !== CONFIRMATION) {
		against(CONFIRMATION_FIELD.name, `Type “${CONFIRMATION}” to confirm.`);
		return;
	}
	await api.users.deleteOwnAccount();
	// Home first: a session ending on this page, which needs an account, would send the viewer to sign in instead.
	try {
		await router.replace({ name: RouteName.Home });
	} finally {
		session.signOut();
		// Said where they land, so no one unsure whether it went through signs in again while it is erased.
		notice.value = 'Your account is being deleted. This can take a few minutes.';
	}
}, describe);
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
		<!--
			TODO(franco-grobler/streamy-backend#19): ask for the password once the API requires it; a phrase only shows the
			viewer means it, not that it is their account.
		-->
		<!-- A form of its one field, so Enter in it confirms as the button does. -->
		<form @submit.prevent="submit">
			<TextField
				v-model="typed"
				:label="`To confirm, type “${CONFIRMATION}”`"
				:input="CONFIRMATION_FIELD"
				:errors="fields[CONFIRMATION_FIELD.name]"
			/>
		</form>
	</ConfirmDeletion>
</template>

<style scoped>
.opener {
	justify-self: start;
}
</style>
