<script setup lang="ts">
import { computed, shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import ChannelBells from '@/components/ChannelBells.vue';
import NotificationPreferencesForm from '@/components/NotificationPreferencesForm.vue';
import PageProblem from '@/components/PageProblem.vue';
import { useAsync } from '@/composables/use-async';
import type { BellLevel } from '@/lib/notifications';

const api = useApi();
const { state, reload } = useAsync(async () => api.notifications.getNotificationPreferences());
/** The default level the form saved since the page loaded, if it did. */
const savedDefault = shallowRef<BellLevel>();
// Read once for the whole page, and handed to each channel that follows it: no channel asks for it again.
const defaultLevel = computed(
	() => savedDefault.value ?? (state.value.status === 'ready' ? state.value.data.defaultLevel : undefined),
);
</script>

<template>
	<section class="notification-settings form-page" aria-labelledby="notification-settings-title">
		<h1 id="notification-settings-title">Notifications</h1>
		<p v-if="state.status === 'loading'" role="status">Loading your settings…</p>
		<NotificationPreferencesForm
			v-else-if="state.status === 'ready'"
			:preferences="state.data"
			@saved="savedDefault = $event"
		/>
		<PageProblem v-else thing="notification settings" :error="state.error" @retry="reload" />
		<ChannelBells :default-level="defaultLevel" />
	</section>
</template>

<style scoped>
/* A section, so already a grid (base.css): wider gaps, between the form and the channels. */
.notification-settings {
	gap: var(--space-6);
}
</style>
