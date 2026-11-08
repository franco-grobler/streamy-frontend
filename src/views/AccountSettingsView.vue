<script setup lang="ts">
import { useApi } from '@/api/plugin';
import DeleteAccount from '@/components/DeleteAccount.vue';
import PageProblem from '@/components/PageProblem.vue';
import ProfileForm from '@/components/ProfileForm.vue';
import ViewerPreferencesForm from '@/components/ViewerPreferencesForm.vue';
import { useAsync } from '@/composables/use-async';

const api = useApi();
// The page edits both, so it waits for both: either failing is the account failing to load.
const { state, reload } = useAsync(async () => {
	const [profile, preferences] = await Promise.all([api.users.getOwnProfile(), api.users.getPreferences()]);
	return { profile, preferences };
});
</script>

<template>
	<section class="account-settings" aria-labelledby="account-settings-title">
		<h1 id="account-settings-title">Account</h1>
		<p v-if="state.status === 'loading'" role="status">Loading your account…</p>
		<template v-else-if="state.status === 'ready'">
			<section class="part" aria-labelledby="profile-title">
				<h2 id="profile-title">Profile</h2>
				<ProfileForm :profile="state.data.profile" />
			</section>
			<section class="part" aria-labelledby="watching-title">
				<h2 id="watching-title">Watching</h2>
				<ViewerPreferencesForm :preferences="state.data.preferences" />
			</section>
			<section class="part" aria-labelledby="delete-title">
				<h2 id="delete-title">Delete account</h2>
				<DeleteAccount />
			</section>
		</template>
		<PageProblem v-else thing="account" :error="state.error" @retry="reload" />
	</section>
</template>

<style scoped>
/* A section, so already a grid (base.css): wider gaps, between its parts. */
.account-settings {
	gap: var(--space-8);
	max-inline-size: var(--form-max-inline);
}

.part {
	gap: var(--space-4);
}
</style>
