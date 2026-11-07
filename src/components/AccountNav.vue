<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import AccountMenu from '@/components/AccountMenu.vue';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

const session = useSession();
const route = useRoute();

/** Signing in brings the viewer back to the page they were on; from the sign-in page itself, to the home page. */
const signInQuery = computed(() => (route.name === RouteName.SignIn ? {} : { next: route.fullPath }));
</script>

<template>
	<AccountMenu v-if="session.signedIn.value" />
	<RouterLink v-else class="sign-in-link" :to="{ name: RouteName.SignIn, query: signInQuery }">Sign in</RouterLink>
</template>

<style scoped>
.sign-in-link {
	flex: none;
	font-weight: var(--weight-semibold);
	text-decoration: none;
	white-space: nowrap;
}
</style>
