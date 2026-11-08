<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { useApi } from '@/api/plugin';
import { useAsync } from '@/composables/use-async';
import { useHeaderPopup } from '@/composables/use-header-popup';
import { useSavedProfile } from '@/composables/use-saved-profile';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

const api = useApi();
const session = useSession();
const route = useRoute();
const saved = useSavedProfile();
const opener = useTemplateRef('opener');

// The profile is asked for once a kept session is restored, so the request carries its token.
const { state } = useAsync(async () => {
	await session.ready;
	return api.users.getOwnProfile();
});

/** The profile as last saved here, else as loaded: an edit on the settings page shows here at once. */
const profile = computed(() => saved.value ?? (state.value.status === 'ready' ? state.value.data : undefined));
const name = computed(() => profile.value?.displayName ?? 'Your account');

/** Whether the menu is open: it closes once one of its links has been followed, or another header popup opens. */
const root = useTemplateRef('root');
const open = useHeaderPopup('account', () => root.value);
watch(
	() => route.fullPath,
	() => {
		open.value = false;
	},
);

/** Escape closes the menu too, which a native <details> doesn't, and hands focus back to its opener. */
const closeFromKeyboard = (): void => {
	if (open.value) {
		open.value = false;
		opener.value?.focus();
	}
};
</script>

<template>
	<details
		ref="root"
		class="account-menu"
		:open="open"
		@toggle="open = ($event.target as HTMLDetailsElement).open"
		@keydown.escape="closeFromKeyboard"
	>
		<summary ref="opener" class="opener" :aria-label="`Account: ${name}`">
			<img v-if="profile?.avatarUrl" class="avatar" :src="profile.avatarUrl" alt="" />
			<span v-else class="avatar initial" aria-hidden="true">{{ name.charAt(0) }}</span>
		</summary>
		<div class="panel popup">
			<p class="name">{{ name }}</p>
			<RouterLink :to="{ name: RouteName.Subscriptions }">Subscriptions</RouterLink>
			<RouterLink :to="{ name: RouteName.History }">History</RouterLink>
			<RouterLink :to="{ name: RouteName.Liked }">Liked videos</RouterLink>
			<RouterLink :to="{ name: RouteName.WatchLater }">Watch later</RouterLink>
			<RouterLink :to="{ name: RouteName.YourPlaylists }">Your playlists</RouterLink>
			<RouterLink :to="{ name: RouteName.Studio }">Studio</RouterLink>
			<!--
				TODO(franco-grobler/streamy-backend#9): offered to everyone, as the API can't say yet whether the viewer has a
				channel; once it can, link to theirs instead for someone who has one.
			-->
			<RouterLink :to="{ name: RouteName.CreateChannel }">Create your channel</RouterLink>
			<RouterLink :to="{ name: RouteName.AccountSettings }">Account settings</RouterLink>
			<RouterLink :to="{ name: RouteName.NotificationSettings }">Notification settings</RouterLink>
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
