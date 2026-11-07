<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { useApi } from '@/api/plugin';
import { useAsync } from '@/composables/use-async';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

const api = useApi();
const session = useSession();
const router = useRouter();
const menu = useTemplateRef('menu');
const opener = useTemplateRef('opener');

// The profile is asked for once a kept session is restored, so the request carries its token.
const { state } = useAsync(async () => {
	await session.ready;
	return api.users.getOwnProfile();
});

const profile = computed(() => (state.value.status === 'ready' ? state.value.data : undefined));
const name = computed(() => profile.value?.displayName ?? 'Your account');

/*
 * A native <details> closes only when its summary is toggled. The header outlives navigation, so the menu is closed
 * after each one, or it would stay open over the next page; Escape closes it too and returns focus to its opener.
 */
const close = (): void => {
	menu.value?.removeAttribute('open');
};
onUnmounted(router.afterEach(close));

const closeFromKeyboard = (): void => {
	if (menu.value?.open === true) {
		close();
		opener.value?.focus();
	}
};
</script>

<template>
	<details ref="menu" class="account-menu" @keydown.escape="closeFromKeyboard">
		<summary ref="opener" class="opener" :aria-label="`Account: ${name}`">
			<img v-if="profile?.avatarUrl" class="avatar" :src="profile.avatarUrl" alt="" />
			<span v-else class="avatar initial" aria-hidden="true">{{ name.charAt(0) }}</span>
		</summary>
		<div class="panel popup">
			<p class="name">{{ name }}</p>
			<!--
				TODO(franco-grobler/streamy-backend#9): offered to everyone, as the API can't say yet whether the viewer has a
				channel; once it can, link to theirs instead for someone who has one.
			-->
			<RouterLink :to="{ name: RouteName.CreateChannel }">Create your channel</RouterLink>
			<button type="button" class="quiet" @click="session.signOut()">Sign out</button>
		</div>
	</details>
</template>

<style scoped>
.account-menu {
	position: relative;
	flex: none;
}

.opener {
	display: block;
	border-radius: var(--radius-pill);
	cursor: pointer;
	list-style: none;
}

.opener::-webkit-details-marker {
	display: none;
}

/* Without an avatar, the name's first letter, quiet: the accent is kept for actions. */
.initial {
	display: grid;
	place-items: center;
	background-color: var(--color-surface-sunken);
	color: var(--color-text-muted);
	font-weight: var(--weight-semibold);
}

/* Below the avatar, against the edge it sits by; .popup gives it the outline and lifts it over the page. */
.panel {
	position: absolute;
	inset-block-start: calc(100% + var(--space-2));
	inset-inline-end: 0;
	display: grid;
	gap: var(--space-2);
	justify-items: start;
	min-inline-size: var(--menu-min-inline);
	padding: var(--space-4);
}

.name {
	font-weight: var(--weight-semibold);
}
</style>
