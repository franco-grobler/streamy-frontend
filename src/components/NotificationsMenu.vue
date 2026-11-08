<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import NotificationsInbox from '@/components/NotificationsInbox.vue';
import { useHeaderPopup } from '@/composables/use-header-popup';
import { useUnreadCount } from '@/composables/use-unread-count';

/** The most the badge counts to; past it, "99+". */
const MOST_SHOWN = 99;

const route = useRoute();
const { count, refresh } = useUnreadCount();
const opener = useTemplateRef<HTMLButtonElement>('opener');
const root = useTemplateRef('root');
const open = useHeaderPopup('notifications', () => root.value);

const label = computed(() => (count.value === 0 ? 'Notifications' : `Notifications, ${String(count.value)} unread`));
const badge = computed(() => (count.value > MOST_SHOWN ? `${String(MOST_SHOWN)}+` : String(count.value)));

const toggle = (): void => {
	open.value = !open.value;
};

/** Closes the inbox from the keyboard, and puts focus back on the bell, where the viewer opened it from. */
const close = (): void => {
	open.value = false;
	opener.value?.focus();
};

// Following a notification leaves the inbox behind.
watch(
	() => route.fullPath,
	() => {
		open.value = false;
	},
);
</script>

<template>
	<div ref="root" class="notifications-menu" @keydown.esc="close">
		<button
			ref="opener"
			type="button"
			class="opener quiet"
			:aria-label="label"
			:aria-expanded="open"
			aria-controls="notifications-inbox"
			@click="toggle"
		>
			<svg
				class="bell"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
				focusable="false"
			>
				<path d="M12 3a5 5 0 0 0-5 5v4l-2 3h14l-2-3V8a5 5 0 0 0-5-5z" />
				<path d="M10 18a2 2 0 0 0 4 0" />
			</svg>
			<span v-if="count > 0" class="badge accent-fill tag" aria-hidden="true">{{ badge }}</span>
		</button>
		<div v-if="open" id="notifications-inbox" class="inbox-panel popup">
			<NotificationsInbox @changed="refresh" />
		</div>
	</div>
</template>

<style scoped>
/* Not a positioned box: the inbox hangs from the header (see .inbox-panel). */
.notifications-menu {
	flex: none;
}

/* The bell, with room around it to tap: as tall as the avatar beside it. */
.opener {
	position: relative;
	padding: var(--space-1);
	color: var(--color-text);
}

.bell {
	display: block;
	inline-size: var(--space-6);
}

/* The unread count, over the bell's corner. */
.badge {
	position: absolute;
	inset-block-start: calc(-1 * var(--space-1));
	inset-inline-end: calc(-1 * var(--space-1));
	min-inline-size: var(--space-4);
	border-radius: var(--radius-pill);
	line-height: var(--leading-tight);
	text-align: center;
}

/*
 * Hung from the header, not the bell: on a phone the bell sits too far from the screen's edge for a panel this wide.
 * Just below the header's bottom border (100% alone reaches only its inside), against its far edge, and no wider than
 * the screen.
 */
.inbox-panel {
	position: absolute;
	inset-block-start: calc(100% + var(--border-width));
	inset-inline-end: var(--gutter);
	overflow-y: auto;
	inline-size: min(var(--inbox-inline), calc(100vw - 2 * var(--gutter)));
	max-block-size: var(--inbox-max-block);
	padding: var(--space-4);
}
</style>
