<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useApi } from '@/api/plugin';
import { isSearchType } from '@/lib/search-items';
import { RouteName } from '@/router/routes';

/** How long typing must pause before suggestions are asked for, so a request is not spent on every key. */
const PAUSE_MS = 200;
/** Fewer letters than this suggest too little to be worth asking about. */
const MIN_LETTERS = 2;
const MAX_SUGGESTIONS = 8;
const LIST_ID = 'search-suggestions';

const api = useApi();
const route = useRoute();
const router = useRouter();

const query = shallowRef('');
const suggestions = shallowRef<readonly string[]>([]);
/** The highlighted suggestion's index, or -1 when none is. */
const active = shallowRef(-1);
/** The timer waiting for typing to pause; 0, which clearTimeout ignores, while none is. */
let pause: ReturnType<typeof setTimeout> | 0 = 0;
let latest = 0;

const open = computed(() => suggestions.value.length > 0);
const activeId = computed(() => (active.value === -1 ? undefined : `${LIST_ID}-${String(active.value)}`));

/** Closes the list, and drops any suggestions still on their way. */
const close = (): void => {
	clearTimeout(pause);
	latest += 1;
	suggestions.value = [];
	active.value = -1;
};

// What is in the box: on a results page, the search they are for; anywhere else, nothing.
watch(
	() => route.query['q'],
	(searched) => {
		query.value = typeof searched === 'string' ? searched : '';
		close();
	},
	{ immediate: true },
);

/** Shows `items`, unless a newer request, or closing the list, has overtaken the request they answer. */
const settle = (attempt: number, items: readonly string[]): void => {
	if (attempt === latest) {
		suggestions.value = items;
		active.value = -1;
	}
};

const suggest = async (typed: string): Promise<void> => {
	latest += 1;
	const attempt = latest;
	try {
		const { items } = await api.search.suggest({ q: typed, limit: MAX_SUGGESTIONS });
		settle(attempt, items);
	} catch {
		// Suggestions only help: without them the box still searches.
		settle(attempt, []);
	}
};

const onInput = (): void => {
	clearTimeout(pause);
	const typed = query.value.trim();
	if (typed.length < MIN_LETTERS) {
		close();
		return;
	}
	pause = setTimeout(() => {
		void suggest(typed);
	}, PAUSE_MS);
};

/** Moves the highlight `step` suggestions on, wrapping past either end. */
const move = (step: number): void => {
	const count = suggestions.value.length;
	if (count > 0) {
		const from = active.value === -1 && step < 0 ? count : active.value;
		active.value = (from + step + count) % count;
	}
};

const searchFor = async (terms: string): Promise<void> => {
	close();
	const trimmed = terms.trim();
	if (trimmed !== '') {
		query.value = trimmed;
		// A new search keeps the kind of result chosen on a results page, as its filter shows; anywhere else, every kind.
		const kind =
			route.name === RouteName.Search && isSearchType(route.query['type']) ? { type: route.query['type'] } : {};
		await router.push({ name: RouteName.Search, query: { q: trimmed, ...kind } });
	}
};

/** Searches for the highlighted suggestion, or for what was typed when none is highlighted. */
const submit = async (): Promise<void> => searchFor(suggestions.value[active.value] ?? query.value);
</script>

<template>
	<form class="search-box" role="search" @submit.prevent="submit">
		<input
			v-model="query"
			class="field"
			type="search"
			name="q"
			role="combobox"
			aria-label="Search videos"
			aria-autocomplete="list"
			:aria-expanded="open"
			:aria-controls="LIST_ID"
			:aria-activedescendant="activeId"
			placeholder="Search"
			autocomplete="off"
			enterkeyhint="search"
			@input="onInput"
			@keydown.down.prevent="move(1)"
			@keydown.up.prevent="move(-1)"
			@keydown.esc.prevent="close"
			@blur="close"
		/>
		<!-- Pressing an option keeps focus in the box: the click searches for it, and blurring would close the list first. -->
		<ul v-show="open" :id="LIST_ID" class="suggestions popup" role="listbox" aria-label="Suggestions">
			<li
				v-for="(suggestion, index) in suggestions"
				:id="`${LIST_ID}-${String(index)}`"
				:key="suggestion"
				class="suggestion"
				role="option"
				:aria-selected="index === active"
				@mousedown.prevent
				@click="searchFor(suggestion)"
			>
				{{ suggestion }}
			</li>
		</ul>
		<button type="submit" class="submit" aria-label="Search">
			<svg
				class="icon"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.25"
				stroke-linecap="round"
				aria-hidden="true"
				focusable="false"
			>
				<circle cx="11" cy="11" r="7" />
				<path d="m20 20-4-4" />
			</svg>
		</button>
	</form>
</template>

<style scoped>
/* As wide as a long search needs, in whatever room the header leaves it beside the account. */
.search-box {
	position: relative;
	display: flex;
	flex: 1;
	gap: var(--space-2);
	min-inline-size: 0;
	max-inline-size: var(--search-max-inline);
	margin-inline-start: auto;
}

.field {
	flex: 1;
}

/* Under the box, over the page. */
.suggestions {
	position: absolute;
	inset-inline: 0;
	inset-block-start: calc(100% + var(--space-1));
	padding-block: var(--space-1);
	list-style: none;
}

.suggestion {
	padding-block: var(--space-2);
	padding-inline: var(--space-3);
	cursor: pointer;
}

.suggestion:hover,
.suggestion[aria-selected='true'] {
	background-color: var(--color-surface-sunken);
}

/* An icon, named for screen readers: a word would not leave the box room beside the wordmark on a phone. */
.submit {
	display: inline-flex;
	align-items: center;
	padding-inline: var(--space-3);
}

.icon {
	inline-size: var(--space-6);
}
</style>
