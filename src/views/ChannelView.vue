<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { useApi } from '@/api/plugin';
import ChannelHeader from '@/components/ChannelHeader.vue';
import ChannelPlaylists from '@/components/ChannelPlaylists.vue';
import ChannelVideos from '@/components/ChannelVideos.vue';
import PageProblem from '@/components/PageProblem.vue';
import { useAsync } from '@/composables/use-async';
import { usePageTitle } from '@/composables/use-page-title';
import { RouteName } from '@/router/routes';

const { handle, tab = 'videos' } = defineProps<{
	/** The channel's handle, with its `@`. */
	handle: string;
	/** Which of the channel's lists the page shows. */
	tab?: 'videos' | 'playlists';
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
		<section class="channel-lists" :aria-label="tab === 'videos' ? 'Videos' : 'Playlists'">
			<nav class="choices" aria-label="Channel">
				<RouterLink class="choice" :to="{ name: RouteName.Channel, params: { handle } }">Videos</RouterLink>
				<RouterLink class="choice" :to="{ name: RouteName.ChannelPlaylists, params: { handle } }">Playlists</RouterLink>
			</nav>
			<ChannelVideos v-if="tab === 'videos'" :channel-id="channel.data.id" />
			<ChannelPlaylists v-else :channel-id="channel.data.id" />
		</section>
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
