<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';

import { RouteName } from '@/router/routes';

const route = useRoute();
const router = useRouter();

/** What is in the search box: on a results page, the search they are for; anywhere else, nothing. */
const query = shallowRef('');
watch(
	() => route.query['q'],
	(searched) => {
		query.value = typeof searched === 'string' ? searched : '';
	},
	{ immediate: true },
);

const search = async (): Promise<void> => {
	const terms = query.value.trim();
	if (terms !== '') {
		await router.push({ name: RouteName.Search, query: { q: terms } });
	}
};
</script>

<template>
	<header class="app-header">
		<RouterLink class="wordmark" :to="{ name: RouteName.Home }" aria-label="Streamy home">
			<svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
				<rect class="mark-tile" width="32" height="32" rx="8" />
				<path class="mark-play" d="M12 9.5v13l11-6.5z" />
			</svg>
			<span class="name display">Streamy</span>
		</RouterLink>
		<form class="search" role="search" @submit.prevent="search">
			<input
				v-model="query"
				class="field"
				type="search"
				name="q"
				aria-label="Search videos"
				placeholder="Search"
				autocomplete="off"
				enterkeyhint="search"
			/>
			<button type="submit" class="search-submit" aria-label="Search">
				<svg
					class="search-icon"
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
	</header>
</template>

<style scoped>
.app-header {
	position: sticky;
	inset-block-start: 0;
	z-index: var(--z-header);
	display: flex;
	align-items: center;
	gap: var(--space-4);
	padding-block: var(--space-3);
	padding-inline: var(--gutter);
	border-block-end: var(--border-width) solid var(--color-border);
	background-color: var(--color-surface);
}

.wordmark {
	display: inline-flex;
	flex: none;
	align-items: center;
	gap: var(--space-2);
	color: var(--color-text);
	text-decoration: none;
}

/* Square, from its viewBox: the width sets the height. */
.mark {
	inline-size: var(--space-8);
}

.mark-tile {
	fill: var(--color-accent);
}

.mark-play {
	fill: var(--color-on-accent);
}

.name {
	font-size: var(--text-xl);
}

/* Between the wordmark and the edge, as wide as a long search needs; on a phone, whatever the wordmark leaves. */
.search {
	display: flex;
	flex: 1;
	gap: var(--space-2);
	min-inline-size: 0;
	max-inline-size: var(--search-max-inline);
	margin-inline-start: auto;
}

.search .field {
	flex: 1;
}

/* An icon, named for screen readers: a word would not leave the box room beside the wordmark on a phone. */
.search-submit {
	display: inline-flex;
	align-items: center;
	padding-inline: var(--space-3);
}

.search-icon {
	inline-size: var(--space-6);
}
</style>
