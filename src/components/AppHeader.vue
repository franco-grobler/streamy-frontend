<script setup lang="ts">
import { RouterLink } from 'vue-router';

import AccountNav from '@/components/AccountNav.vue';
import SearchBox from '@/components/SearchBox.vue';
import { RouteName } from '@/router/routes';
</script>

<template>
	<header class="app-header cluster">
		<RouterLink class="wordmark" :to="{ name: RouteName.Home }" aria-label="Streamy home">
			<svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
				<rect class="mark-tile" width="32" height="32" rx="8" />
				<path class="mark-play" d="M12 9.5v13l11-6.5z" />
			</svg>
			<span class="name display">Streamy</span>
		</RouterLink>
		<div class="tools">
			<SearchBox />
			<AccountNav />
		</div>
	</header>
</template>

<style scoped>
.app-header {
	position: sticky;
	inset-block-start: 0;
	z-index: var(--z-header);
	gap: var(--space-3) var(--space-4);
	padding-block: var(--space-3);
	padding-inline: var(--gutter);
	border-block-end: var(--border-width) solid var(--color-border);
	background-color: var(--color-surface);
}

/*
 * The search and the account, together: beside the wordmark while they have --header-tools-min-inline of room, and on
 * a row of their own under it otherwise (a phone), so neither is ever left alone on a row.
 */
.tools {
	display: flex;
	flex: 1 1 var(--header-tools-min-inline);
	align-items: center;
	gap: var(--space-4);
	min-inline-size: 0;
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
</style>
