<script setup lang="ts">
import { nextTick, onUnmounted, useTemplateRef } from 'vue';
import { RouterView, useRouter } from 'vue-router';

import AppHeader from '@/components/AppHeader.vue';
import SkipLink from '@/components/SkipLink.vue';
import { provideSavedProfile } from '@/composables/use-saved-profile';
import { keepsPage } from '@/router';

provideSavedProfile();

const main = useTemplateRef<HTMLElement>('main');

/*
 * After a client-side navigation, focus moves to the new page, as a full page load would put it: otherwise a keyboard
 * or screen reader user is left on the link they followed. The first load is left alone, and so is a navigation that
 * keeps the page (another tab, another category): focus stays on the choice that made it, to make another.
 */
const stopFocusing = useRouter().afterEach(async (to, from) => {
	if (from.matched.length > 0 && !keepsPage(to, from)) {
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
