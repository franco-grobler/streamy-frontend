<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { RouteName } from '@/router/routes';

const { channelId, title } = defineProps<{
	/** The channel's id, when it is known: then the name links to the channel's page. */
	channelId?: string | undefined;
	title: string;
}>();
</script>

<template>
	<RouterLink
		v-if="channelId"
		class="channel-link plain-link raised-link"
		:to="{ name: RouteName.ChannelById, params: { id: channelId } }"
	>
		{{ title }}
	</RouterLink>
	<template v-else>{{ title }}</template>
</template>
