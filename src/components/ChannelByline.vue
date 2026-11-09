<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { isNotFound } from '@/api/api-error';
import type { ChannelSummary } from '@/api/types';
import SubscribeButton from '@/components/SubscribeButton.vue';
import { useListedChannel } from '@/composables/use-channel';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { RouteName } from '@/router/routes';

const {
	channelId,
	channel,
	saysFailure = false,
} = defineProps<{
	channelId: string;
	/** The channel as the list naming it described it: then nothing is asked. Without it, the byline looks it up. */
	channel?: DeepReadonly<ChannelSummary> | undefined;
	/** Says so when the channel can't be had, where the byline is all a row shows (a list of channels). */
	saysFailure?: boolean;
}>();

const { state } = useListedChannel(
	() => channelId,
	() => channel,
);
</script>

<template>
	<!--
		Until the channel arrives the line stays empty. If it can't be had, it stays empty under a video, which reads fine
		without its byline; where the byline is the whole row, it says so.
	-->
	<div class="byline">
		<template v-if="state.status === 'ready'">
			<img v-if="state.data.avatarUrl" class="avatar avatar-large" :src="state.data.avatarUrl" alt="" />
			<div>
				<p class="name display">
					<RouterLink class="plain-link" :to="{ name: RouteName.Channel, params: { handle: state.data.handle } }">
						{{ state.data.title }}
					</RouterLink>
				</p>
				<p class="handle secondary">{{ state.data.handle }}</p>
			</div>
			<SubscribeButton :channel-id="channelId" />
		</template>
		<p v-else-if="saysFailure && state.status === 'error'" class="secondary">
			<template v-if="isNotFound(state.error)">This channel is no longer available.</template>
			<template v-else>
				This channel couldn't be loaded.
				<RouterLink :to="{ name: RouteName.ChannelById, params: { id: channelId } }">Open it</RouterLink>
			</template>
		</p>
	</div>
</template>

<style scoped>
/* Held at the avatar's height while the channel loads, so the description below does not jump when it arrives. */
.byline {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--space-3) var(--space-4);
	min-block-size: var(--space-12);
}

.name {
	font-size: var(--text-lg);
}
</style>
