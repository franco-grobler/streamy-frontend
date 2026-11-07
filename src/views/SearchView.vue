<script setup lang="ts">
import { RouterLink } from 'vue-router';

import SearchResults from '@/components/SearchResults.vue';
import { usePageTitle } from '@/composables/use-page-title';
import type { SearchType } from '@/lib/search-items';
import { RouteName } from '@/router/routes';

const { q, type } = defineProps<{
	/** What was searched for, trimmed; empty when nothing was. */
	q: string;
	/** The kind of result asked for; every kind when absent. */
	type?: SearchType | undefined;
}>();

/** The filter's choices, each a link, so a filtered search can be shared like any other. */
const KINDS: readonly { readonly label: string; readonly type?: SearchType }[] = [
	{ label: 'All' },
	{ label: 'Videos', type: 'video' },
	{ label: 'Channels', type: 'channel' },
	{ label: 'Playlists', type: 'playlist' },
];

usePageTitle(() => (q === '' ? 'Search' : `${q} · Search`));
</script>

<template>
	<section class="search-view" aria-labelledby="search-title">
		<h1 id="search-title">{{ q === '' ? 'Search' : `Results for “${q}”` }}</h1>
		<template v-if="q !== ''">
			<nav class="kinds" aria-label="Kinds of result">
				<!-- Custom, as RouterLink ignores the query in saying which link is current, and every choice shares a path. -->
				<RouterLink
					v-for="kind in KINDS"
					:key="kind.label"
					v-slot="{ href, navigate }"
					custom
					:to="{ name: RouteName.Search, query: kind.type === undefined ? { q } : { q, type: kind.type } }"
				>
					<a class="kind" :href="href" :aria-current="kind.type === type ? 'page' : undefined" @click="navigate">
						{{ kind.label }}
					</a>
				</RouterLink>
			</nav>
			<SearchResults :q="q" :type="type" />
		</template>
		<p v-else>Search for a video with the box at the top of the page.</p>
	</section>
</template>

<style scoped>
.kinds {
	display: flex;
	flex-wrap: wrap;
	gap: var(--space-2);
}

.kind {
	padding-block: var(--space-1);
	padding-inline: var(--space-3);
	border: var(--border-width) solid var(--color-border);
	border-radius: var(--radius-pill);
	color: var(--color-text);
	text-decoration: none;
}

.kind:hover {
	border-color: var(--color-accent);
	color: var(--color-text);
}

.kind[aria-current='page'] {
	border-color: var(--color-accent);
	color: var(--color-accent);
	font-weight: var(--weight-semibold);
}
</style>
