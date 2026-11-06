<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import { isNotFound } from '@/api/api-error';
import { RouteName } from '@/router/routes';

const { thing, error } = defineProps<{
	/** What the page is of, in the singular: "video", "playlist". */
	thing: string;
	/** Why it could not be shown. */
	error: unknown;
}>();

const emit = defineEmits<{ retry: [] }>();

// The API reports a private one as absent rather than forbidden, so as not to confirm that it exists.
const missing = computed(() => isNotFound(error));
</script>

<template>
	<section v-if="missing" class="notice" aria-labelledby="missing-title">
		<h1 id="missing-title">This {{ thing }} isn't available</h1>
		<p>It may have been removed, or it's private.</p>
		<RouterLink :to="{ name: RouteName.Home }">Go to the home page</RouterLink>
	</section>
	<div v-else class="notice" role="alert">
		<h1>The {{ thing }} could not be loaded</h1>
		<p>Check your connection and try again.</p>
		<button type="button" @click="emit('retry')">Try again</button>
	</div>
</template>
