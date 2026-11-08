<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import AccountMenu from '@/components/AccountMenu.vue';
import NotificationsMenu from '@/components/NotificationsMenu.vue';
import { provideHeaderPopups } from '@/composables/use-header-popup';
import { signInLocation } from '@/router/locations';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

const session = useSession();
const route = useRoute();
// The notifications and the account menu open from the same corner: one at a time.
provideHeaderPopups();

/** Signing in brings the viewer back to the page they were on; from the sign-in page itself, to the home page. */
const signIn = computed(() =>
	route.name === RouteName.SignIn ? { name: RouteName.SignIn } : signInLocation(route.fullPath),
);
</script>

<template>
	<template v-if="session.signedIn.value">
		<NotificationsMenu />
		<AccountMenu />
	</template>
	<RouterLink v-else class="sign-in-link" :to="signIn">Sign in</RouterLink>
</template>

<style scoped>
.sign-in-link {
	flex: none;
	font-weight: var(--weight-semibold);
	text-decoration: none;
	white-space: nowrap;
}
</style>
