<script setup lang="ts">
import { watchEffect } from 'vue';

import SearchResults from '@/components/SearchResults.vue';
import { documentTitle } from '@/router';

const { q } = defineProps<{
	/** What was searched for, trimmed; empty when nothing was. */
	q: string;
}>();

watchEffect(() => {
	document.title = documentTitle(q === '' ? 'Search' : `${q} – Search`);
});
</script>

<template>
	<section class="search-view" aria-labelledby="search-title">
		<h1 id="search-title">{{ q === '' ? 'Search' : `Results for “${q}”` }}</h1>
		<SearchResults v-if="q !== ''" :q="q" />
		<p v-else>Search for a video with the box at the top of the page.</p>
	</section>
</template>
