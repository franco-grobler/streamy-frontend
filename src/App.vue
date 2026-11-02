<script setup lang="ts">
import { nextTick, onUnmounted, useTemplateRef } from 'vue';
import { RouterView, useRouter } from 'vue-router';

import AppHeader from '@/components/AppHeader.vue';
import SkipLink from '@/components/SkipLink.vue';

const main = useTemplateRef<HTMLElement>('main');

/*
 * After a client-side navigation, focus moves to the new page, as a full page load would put it: otherwise a keyboard
 * or screen reader user is left on the link they followed. The first load is left alone.
 */
const stopFocusing = useRouter().afterEach(async (_to, from) => {
	if (from.matched.length > 0) {
		await nextTick();
		main.value?.focus();
	}
});
onUnmounted(stopFocusing);
</script>

<template>
	<SkipLink target="main" />
	<AppHeader />
	<main id="main" ref="main" tabindex="-1">
		<RouterView />
	</main>
</template>
