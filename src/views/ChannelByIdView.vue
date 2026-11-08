<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';

import PageProblem from '@/components/PageProblem.vue';
import { useChannel } from '@/composables/use-channel';
import { RouteName } from '@/router/routes';

const { id } = defineProps<{ id: string }>();

const router = useRouter();
const { state: channel, reload } = useChannel(() => id);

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
