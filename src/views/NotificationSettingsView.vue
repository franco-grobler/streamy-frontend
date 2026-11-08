<script setup lang="ts">
import { useApi } from '@/api/plugin';
import ChannelBells from '@/components/ChannelBells.vue';
import NotificationPreferencesForm from '@/components/NotificationPreferencesForm.vue';
import PageProblem from '@/components/PageProblem.vue';
import { useAsync } from '@/composables/use-async';

const api = useApi();
const { state, reload } = useAsync(async () => api.notifications.getNotificationPreferences());
</script>

<template>
	<section class="notification-settings" aria-labelledby="notification-settings-title">
		<h1 id="notification-settings-title">Notifications</h1>
		<p v-if="state.status === 'loading'" role="status">Loading your settings…</p>
		<NotificationPreferencesForm v-else-if="state.status === 'ready'" :preferences="state.data" />
		<PageProblem v-else thing="notification settings" :error="state.error" @retry="reload" />
		<ChannelBells />
	</section>
</template>

<style scoped>
/* A section, so already a grid (base.css): wider gaps, between the form and the channels. */
.notification-settings {
	gap: var(--space-6);
	max-inline-size: var(--form-max-inline);
}
</style>
