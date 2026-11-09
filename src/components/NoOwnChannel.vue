<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router';

import { RouteName } from '@/router/routes';

const route = useRoute();
</script>

<template>
	<!-- For a studio page whose viewer has no channel, as the API says: once it is made, they are brought back here. -->
	<p class="no-own-channel">
		You don't have a channel yet.
		<RouterLink :to="{ name: RouteName.CreateChannel, query: { next: route.fullPath } }"
			>Create your channel</RouterLink
		>
		to upload videos and see how they do.
	</p>
</template>
