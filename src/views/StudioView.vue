<script setup lang="ts">
import { RouterLink } from 'vue-router';

import NoOwnChannel from '@/components/NoOwnChannel.vue';
import PageProblem from '@/components/PageProblem.vue';
import StudioVideos from '@/components/StudioVideos.vue';
import { useOwnChannel } from '@/composables/use-own-channel';
import { RouteName } from '@/router/routes';

const { state, reload } = useOwnChannel();
</script>

<template>
	<PageProblem v-if="state.status === 'error'" thing="studio" :error="state.error" @retry="reload" />
	<section v-else class="studio" aria-labelledby="studio-title">
		<h1 id="studio-title">Studio</h1>
		<p v-if="state.status === 'loading'" role="status">Loading your channel…</p>
		<template v-else-if="state.data">
			<div class="own-channel">
				<img v-if="state.data.avatarUrl" class="avatar" :src="state.data.avatarUrl" alt="" />
				<div>
					<p class="display">{{ state.data.title }}</p>
					<RouterLink class="secondary" :to="{ name: RouteName.Channel, params: { handle: state.data.handle } }">
						{{ state.data.handle }}
					</RouterLink>
				</div>
			</div>
			<div class="cluster actions">
				<RouterLink class="control" :to="{ name: RouteName.StudioUpload }">Upload a video</RouterLink>
				<RouterLink :to="{ name: RouteName.StudioChannel }">Channel settings</RouterLink>
				<RouterLink :to="{ name: RouteName.StudioAnalytics }">Analytics</RouterLink>
			</div>
			<StudioVideos :channel-id="state.data.id" />
		</template>
		<NoOwnChannel v-else />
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
