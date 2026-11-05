<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { RouteName } from '@/router/routes';

const { missing } = defineProps<{
	/** Whether the video is missing or private, rather than unreachable for now. */
	missing: boolean;
}>();

const emit = defineEmits<{ retry: [] }>();
</script>

<template>
	<section v-if="missing" class="notice" aria-labelledby="missing-title">
		<h1 id="missing-title">This video isn't available</h1>
		<p>It may have been removed, or it's private.</p>
		<RouterLink :to="{ name: RouteName.Home }">Go to the home page</RouterLink>
	</section>
	<div v-else class="notice" role="alert">
		<h1>The video could not be loaded</h1>
		<p>Check your connection and try again.</p>
		<button type="button" @click="emit('retry')">Try again</button>
	</div>
</template>
