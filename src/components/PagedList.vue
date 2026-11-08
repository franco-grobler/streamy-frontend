<script setup lang="ts" generic="TItem extends { readonly id: string }">
import { computed, nextTick, useTemplateRef } from 'vue';

import type { Pages } from '@/composables/use-pages';

const {
	pages,
	noun,
	quiet = false,
	grid = false,
	added = [],
	addedFirst = false,
} = defineProps<{
	/** The list, a page at a time, as usePages loads it. */
	pages: Pages<TItem>;
	/** What the list holds, in the plural: it words the list's messages ("Show more replies"). */
	noun: string;
	/** A quiet button, for a list inside other content. */
	quiet?: boolean;
	/** Lays the items out as the grid of video cards, not one under another. */
	grid?: boolean;
	/**
	 * Items added since the list was loaded, such as comments the viewer posted: shown after the loaded ones, or before
	 * them when `addedFirst`, and left out of any later page that brings them again.
	 */
	added?: readonly TItem[];
	addedFirst?: boolean;
}>();

defineSlots<{
	/** An item, and where it is in the list, counting from 0. */
	item: (scope: { item: TItem; index: number }) => unknown;
	/** What to say when the list has nothing in it; "No {noun} yet." by default. */
	empty?: () => unknown;
}>();

const list = useTemplateRef<HTMLOListElement>('list');
const items = computed(() => {
	const addedIds = new Set<string>();
	for (const item of added) {
		addedIds.add(item.id);
	}
	const loaded: TItem[] = [];
	for (const item of pages.items.value) {
		if (!addedIds.has(item.id)) {
			loaded.push(item);
		}
	}
	return addedFirst ? [...added, ...loaded] : [...loaded, ...added];
});
const status = computed(() => pages.status.value);
const hasMore = computed(() => pages.hasMore.value);

/*
 * One button asks for more, says when they are loading, and offers to try again. It stays the same element while the
 * page loads, so keyboard focus stays on it; once the page arrives, focus moves to its first item.
 */
const label = computed(() => {
	if (status.value === 'error') {
		return 'Try again';
	}
	return status.value === 'loading' ? `Loading ${noun}…` : `Show more ${noun}`;
});

const showMore = async (): Promise<void> => {
	if (status.value === 'loading') {
		return;
	}
	const shown = items.value.length;
	await pages.loadMore();
	await nextTick();
	// Reading carries on from the first new item, and the button goes with the last page.
	list.value?.querySelectorAll<HTMLElement>(':scope > li')[shown]?.focus();
};
</script>

<template>
	<ol v-if="items.length > 0" ref="list" :class="grid ? 'video-grid' : 'paged-list'" role="list">
		<li v-for="(item, index) in items" :key="item.id" tabindex="-1">
			<slot name="item" :item="item" :index="index" />
		</li>
	</ol>
	<p v-else-if="status === 'loading'" role="status">Loading {{ noun }}…</p>
	<!-- Nothing to show is only nothing once there is nothing more: a page whose items were all left out may have more. -->
	<p v-else-if="status === 'ready' && !hasMore">
		<slot name="empty">No {{ noun }} yet.</slot>
	</p>
	<p v-if="status === 'error'" role="alert">
		{{ items.length === 0 ? 'The' : 'More' }} {{ noun }} could not be loaded. Check your connection and try again.
	</p>
	<button
		v-if="status === 'error' || (hasMore && (items.length > 0 || status === 'ready'))"
		type="button"
		class="more"
		:class="{ quiet }"
		:aria-disabled="status === 'loading'"
		@click="showMore"
	>
		{{ label }}
	</button>
</template>

<style scoped>
.paged-list {
	display: grid;
	gap: var(--space-6);
}

.more {
	justify-self: start;
}
</style>
