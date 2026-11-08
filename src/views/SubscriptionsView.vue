<script setup lang="ts">
import ChannelByline from '@/components/ChannelByline.vue';
import PagedList from '@/components/PagedList.vue';
import VideoCardGrid from '@/components/VideoCardGrid.vue';
import { useOwnPages } from '@/composables/use-own-pages';
import { mapPage } from '@/composables/use-pages';
import { provideAllSubscribed } from '@/composables/use-subscriptions';
import { keyedByVideo } from '@/lib/video-cards';

// Both are the viewer's own: each is asked for with their token.
const videos = useOwnPages(
	async (api, query) => mapPage(await api.feed.getSubscriptionFeed(query), keyedByVideo),
	() => 'subscriptions',
);
const channels = useOwnPages(
	async (api, query) => api.engagement.listSubscriptions(query),
	() => 'subscriptions',
);
// Every channel listed here is subscribed to: their subscribe buttons need not ask.
provideAllSubscribed();
</script>

<template>
	<section class="subscriptions" aria-labelledby="subscriptions-title">
		<h1 id="subscriptions-title">Subscriptions</h1>
		<section aria-labelledby="latest-title">
			<h2 id="latest-title">Latest videos</h2>
			<VideoCardGrid :pages="videos" noun="videos">
				<template #empty>New videos from the channels you subscribe to appear here.</template>
			</VideoCardGrid>
		</section>
		<section aria-labelledby="channels-title">
			<h2 id="channels-title">Channels</h2>
			<!--
				A subscription names only its channel: each byline looks its channel up, one request per row, and says so when
				it can't. TODO(franco-grobler/streamy-backend#13): the channel with each subscription, or a batch lookup.
			-->
			<PagedList :pages="channels" noun="channels" quiet>
				<template #item="{ item }">
					<ChannelByline :channel-id="item.channelId" says-failure />
				</template>
				<template #empty>You don't subscribe to any channels yet.</template>
			</PagedList>
		</section>
	</section>
</template>

<style scoped>
.subscriptions {
	gap: var(--space-8);
}
</style>
