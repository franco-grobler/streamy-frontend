<script setup lang="ts">
import { useApi } from '@/api/plugin';
import ChannelHeader from '@/components/ChannelHeader.vue';
import ChannelVideos from '@/components/ChannelVideos.vue';
import PageProblem from '@/components/PageProblem.vue';
import { useAsync } from '@/composables/use-async';
import { usePageTitle } from '@/composables/use-page-title';

const { handle } = defineProps<{
	/** The channel's handle, with its `@`. */
	handle: string;
}>();

const api = useApi();
const { state: channel, reload } = useAsync(
	async () => api.users.getChannelByHandle(handle),
	() => handle,
);

usePageTitle(() => (channel.value.status === 'ready' ? channel.value.data.title : undefined));
</script>

<template>
	<article v-if="channel.status === 'ready'" class="channel" aria-labelledby="channel-title">
		<ChannelHeader :channel="channel.data" />
		<ChannelVideos :channel-id="channel.data.id" />
	</article>
	<p v-else-if="channel.status === 'loading'" role="status">Loading the channel…</p>
	<PageProblem
		v-else
		thing="channel"
		:error="channel.error"
		reason="Its handle may have changed, or it may have been removed."
		@retry="reload"
	/>
</template>

<style scoped>
.channel {
	display: grid;
	gap: var(--space-8);
}
</style>
