<script setup lang="ts">
import { RouterLink } from 'vue-router';

import ClaimChannel from '@/components/ClaimChannel.vue';
import PageProblem from '@/components/PageProblem.vue';
import StudioVideos from '@/components/StudioVideos.vue';
import { useOwnChannel } from '@/composables/use-own-channel';
import { forgetChannel } from '@/lib/remembered-channels';
import { RouteName } from '@/router/routes';

const { state, reload, claim } = useOwnChannel();

/** Forgets the channel this browser took as the viewer's, so they are asked again: it isn't theirs, they say. */
const notYours = async (userId: string): Promise<void> => {
	forgetChannel(userId);
	await reload();
};
</script>

<template>
	<PageProblem v-if="state.status === 'error'" thing="studio" :error="state.error" @retry="reload" />
	<section v-else class="studio" aria-labelledby="studio-title">
		<h1 id="studio-title">Studio</h1>
		<p v-if="state.status === 'loading'" role="status">Loading your channel…</p>
		<template v-else-if="state.data.channel">
			<div class="own-channel">
				<img v-if="state.data.channel.avatarUrl" class="avatar" :src="state.data.channel.avatarUrl" alt="" />
				<div>
					<p class="display">{{ state.data.channel.title }}</p>
					<RouterLink
						class="secondary"
						:to="{ name: RouteName.Channel, params: { handle: state.data.channel.handle } }"
					>
						{{ state.data.channel.handle }}
					</RouterLink>
				</div>
			</div>
			<!-- The API can't say whose a channel is, so the studio says which one this browser took as theirs. -->
			<p class="remembered secondary">
				This browser remembers this channel as yours.
				<button type="button" class="quiet" @click="notYours(state.data.userId)">Not yours? Change channel</button>
			</p>
			<div class="cluster actions">
				<RouterLink class="control" :to="{ name: RouteName.StudioUpload }">Upload a video</RouterLink>
				<RouterLink :to="{ name: RouteName.StudioChannel }">Channel settings</RouterLink>
				<RouterLink :to="{ name: RouteName.StudioAnalytics }">Analytics</RouterLink>
			</div>
			<StudioVideos :channel-id="state.data.channel.id" />
		</template>
		<ClaimChannel v-else :user-id="state.data.userId" :claim="claim" />
	</section>
</template>

<style scoped>
.studio {
	display: grid;
	gap: var(--space-6);
}

.actions {
	gap: var(--space-6);
}

.own-channel {
	display: flex;
	align-items: center;
	gap: var(--space-3);
}
</style>
