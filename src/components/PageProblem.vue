<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import { isAgeRestricted, isNotFound } from '@/api/api-error';
import RestrictedModeLink from '@/components/RestrictedModeLink.vue';
import { RouteName } from '@/router/routes';

const {
	thing,
	error,
	reason = "It may have been removed, or it's private.",
} = defineProps<{
	/** What the page is of, in the singular: "video", "playlist", "channel", "page". */
	thing: string;
	/** Why it could not be shown; absent for a page that does not exist at all. */
	error?: unknown;
	/** For a missing thing, why it may be gone. */
	reason?: string;
}>();

const emit = defineEmits<{ retry: [] }>();

// The API reports a private one as absent rather than forbidden, so as not to confirm that it exists.
const missing = computed(() => error === undefined || isNotFound(error));
</script>

<template>
	<!-- Not a failure: restricted mode hides it, and the viewer can change that. -->
	<section v-if="isAgeRestricted(error)" class="notice" aria-labelledby="restricted-title">
		<h1 id="restricted-title">This {{ thing }} is age-restricted</h1>
		<p>Restricted mode hides age-restricted videos from you.</p>
		<RestrictedModeLink />
	</section>
	<section v-else-if="missing" class="notice" aria-labelledby="missing-title">
		<h1 id="missing-title">This {{ thing }} isn't available</h1>
		<p>{{ reason }}</p>
		<RouterLink :to="{ name: RouteName.Home }">Go to the home page</RouterLink>
	</section>
	<div v-else class="notice" role="alert">
		<h1>The {{ thing }} could not be loaded</h1>
		<p>Check your connection and try again.</p>
		<button type="button" @click="emit('retry')">Try again</button>
	</div>
</template>
