<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';

import { useApi } from '@/api/plugin';
import PageProblem from '@/components/PageProblem.vue';
import { useAsync } from '@/composables/use-async';
import { RouteName } from '@/router/routes';

const { id } = defineProps<{ id: string }>();

const api = useApi();
const router = useRouter();
const { state: channel, reload } = useAsync(
	async () => api.users.getChannel(id),
	() => id,
);

// A channel's address is its handle: once that is known, the page moves there, in place of this one in the history.
watch(channel, async (found) => {
	if (found.status === 'ready') {
		await router.replace({ name: RouteName.Channel, params: { handle: found.data.handle } });
	}
});
</script>

<template>
	<PageProblem
		v-if="channel.status === 'error'"
		thing="channel"
		:error="channel.error"
		reason="It may have been removed."
		@retry="reload"
	/>
	<p v-else role="status">Loading the channel…</p>
</template>
