<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { RouteName } from '@/router/routes';
</script>

<template>
	<header class="app-header">
		<RouterLink class="wordmark" :to="{ name: RouteName.Home }" aria-label="Streamy home">
			<svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
				<rect class="mark-tile" width="32" height="32" rx="8" />
				<path class="mark-play" d="M12 9.5v13l11-6.5z" />
			</svg>
			<span class="name">Streamy</span>
		</RouterLink>
	</header>
</template>

<style scoped>
.app-header {
	position: sticky;
	inset-block-start: 0;
	z-index: var(--z-header);
	display: flex;
	align-items: center;
	padding-block: var(--space-3);
	padding-inline: var(--gutter);
	border-block-end: var(--border-width) solid var(--color-border);
	background-color: var(--color-surface);
}

.wordmark {
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
	color: var(--color-text);
	text-decoration: none;
}

.mark {
	inline-size: var(--space-8);
	block-size: var(--space-8);
}

.mark-tile {
	fill: var(--color-accent);
}

.mark-play {
	fill: var(--color-on-accent);
}

.name {
	font-family: var(--font-display);
	font-size: var(--text-xl);
	font-weight: var(--weight-bold);
	letter-spacing: var(--tracking-display);
}
</style>
