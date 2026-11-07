<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { useApi } from '@/api/plugin';
import { useAsync } from '@/composables/use-async';
import { RouteName } from '@/router/routes';

const { channelId } = defineProps<{ channelId: string }>();

const api = useApi();
const { state } = useAsync(
	async () => api.users.getChannel(channelId),
	() => channelId,
);
</script>

<template>
	<!-- Until the channel arrives, or if it cannot, the line stays empty: the video reads fine without its byline. -->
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
		</template>
	</div>
</template>

<style scoped>
/* Held at the avatar's height while the channel loads, so the description below does not jump when it arrives. */
.byline {
	display: flex;
	align-items: center;
	gap: var(--space-3);
	min-block-size: var(--space-12);
}

.name {
	font-size: var(--text-lg);
}
</style>
