<script setup lang="ts">
import { useApi } from '@/api/plugin';
import PageProblem from '@/components/PageProblem.vue';
import ProfileForm from '@/components/ProfileForm.vue';
import { useAsync } from '@/composables/use-async';

const api = useApi();
const { state, reload } = useAsync(async () => api.users.getOwnProfile());
</script>

<template>
	<section class="account-settings" aria-labelledby="account-settings-title">
		<h1 id="account-settings-title">Account</h1>
		<p v-if="state.status === 'loading'" role="status">Loading your account…</p>
		<section v-else-if="state.status === 'ready'" class="part" aria-labelledby="profile-title">
			<h2 id="profile-title">Profile</h2>
			<ProfileForm :profile="state.data" />
		</section>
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
