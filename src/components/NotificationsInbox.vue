<script setup lang="ts">
import { computed, onMounted, shallowRef, useTemplateRef } from 'vue';

import { isNotFound } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import type { InboxEntry } from '@/api/types';
import NotificationEntry from '@/components/NotificationEntry.vue';
import PagedList from '@/components/PagedList.vue';
import { failureMessage } from '@/composables/use-form';
import { type Pages, usePages } from '@/composables/use-pages';

const emit = defineEmits<{
	/** The inbox changed what is unread, so the badge needs asking again. */
	changed: [];
}>();

const api = useApi();
const pages = usePages(
	async (query) => api.notifications.listNotifications(query),
	() => 'inbox',
);
const now = new Date();

/** What was read or dismissed here, kept apart from the pages the API gave, which are not asked for again. */
const read = shallowRef<ReadonlySet<string>>(new Set());
const dismissed = shallowRef<ReadonlySet<string>>(new Set());
const allRead = shallowRef(false);
/** Why the last change failed, for the viewer; none while changes go through. */
const problem = shallowRef<string>();
const heading = useTemplateRef('heading');

// The inbox opens from the bell: focus comes into it, at its heading, so a screen reader says what opened.
onMounted(() => {
	heading.value?.focus();
});

const shown: Pages<InboxEntry> = {
	...pages,
	items: computed(() => {
		const kept: InboxEntry[] = [];
		for (const entry of pages.items.value) {
			if (!dismissed.value.has(entry.id)) {
				kept.push(entry);
			}
		}
		return kept;
	}),
};

/**
 * Asks the API to `change` the inbox; once it has, notes the change with `note`, and has the badge asked again. A 404
 * means the notification is gone already (dismissed in another tab), which is the change made.
 */
const act = async (change: () => Promise<unknown>, note: () => void): Promise<void> => {
	problem.value = undefined;
	try {
		await change();
	} catch (error) {
		if (!isNotFound(error)) {
			problem.value = failureMessage('That could not be done', error);
			return;
		}
	}
	note();
	emit('changed');
};

const markRead = async (id: string): Promise<void> =>
	act(
		async () => api.notifications.markRead(id),
		() => {
			read.value = new Set([...read.value, id]);
		},
	);

const dismiss = async (id: string): Promise<void> =>
	act(
		async () => api.notifications.dismissNotification(id),
		() => {
			dismissed.value = new Set([...dismissed.value, id]);
		},
	);

const markAllRead = async (): Promise<void> =>
	act(
		async () => api.notifications.markAllRead(),
		() => {
			allRead.value = true;
		},
	);
</script>

<template>
	<section class="notifications-inbox" aria-labelledby="inbox-title">
		<div class="cluster heading">
			<h2 id="inbox-title" ref="heading" class="inbox-title" tabindex="-1">Notifications</h2>
			<button type="button" class="quiet" @click="markAllRead">Mark all as read</button>
		</div>
		<p v-if="problem" role="alert">{{ problem }}</p>
		<PagedList :pages="shown" noun="notifications" quiet>
			<template #item="{ item }">
				<NotificationEntry
					:entry="item"
					:read="allRead || item.read || read.has(item.id)"
					:now="now"
					@read="markRead(item.id)"
					@dismiss="dismiss(item.id)"
				/>
			</template>
			<template #empty>You're all caught up.</template>
		</PagedList>
	</section>
</template>

<style scoped>
.heading {
	justify-content: space-between;
}

/* The inbox's heading, at the size of the text it heads: it opens from the header, not as a page. */
.inbox-title {
	font-size: var(--text-lg);
}
</style>
