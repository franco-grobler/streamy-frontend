<script setup lang="ts">
import { computed } from 'vue';

import QueryChoices from '@/components/QueryChoices.vue';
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

const kinds = computed(() =>
	KINDS.map((kind) => ({
		key: kind.label,
		label: kind.label,
		to: { name: RouteName.Search, query: kind.type === undefined ? { q } : { q, type: kind.type } },
		current: kind.type === type,
	})),
);

usePageTitle(() => (q === '' ? 'Search' : `${q} · Search`));
</script>

<template>
	<section class="search-view" aria-labelledby="search-title">
		<h1 id="search-title">{{ q === '' ? 'Search' : `Results for “${q}”` }}</h1>
		<template v-if="q !== ''">
			<QueryChoices label="Kinds of result" :choices="kinds" />
			<SearchResults :q="q" :type="type" />
		</template>
		<p v-else>Search for a video with the box at the top of the page.</p>
	</section>
</template>
