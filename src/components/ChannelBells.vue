<script setup lang="ts">
import ChannelBell from '@/components/ChannelBell.vue';
import PagedList from '@/components/PagedList.vue';
import { useOwnSubscriptions } from '@/composables/use-own-pages';
import type { BellLevel } from '@/lib/notifications';

const { defaultLevel } = defineProps<{
	/** The viewer's default level, once the page has it: each channel that follows it says which it is. */
	defaultLevel?: BellLevel | undefined;
}>();

const pages = useOwnSubscriptions();
</script>

<template>
	<section class="channel-bells" aria-labelledby="channel-bells-title">
		<h2 id="channel-bells-title">Channels you subscribe to</h2>
		<p class="secondary">Choose how much you hear from one channel, whatever your default.</p>
		<PagedList :pages="pages" noun="subscriptions" quiet>
			<template #item="{ item }">
				<ChannelBell :channel-id="item.channelId" :channel="item.channel" :default-level="defaultLevel" />
			</template>
			<template #empty>You don't subscribe to any channels yet.</template>
		</PagedList>
	</section>
</template>
