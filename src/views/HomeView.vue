<script setup lang="ts">
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import type { Category } from '@/api/types';
import QueryChoices from '@/components/QueryChoices.vue';
import VideoCard from '@/components/VideoCard.vue';
import { failureMessage } from '@/composables/use-form';
import { usePageTitle } from '@/composables/use-page-title';
import { useTrending } from '@/composables/use-trending';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { RouteName } from '@/router/routes';

const { category } = defineProps<{
	/** The slug of the category trending is narrowed to, from the address; every category when absent. */
	category?: string | undefined;
}>();

const { state, categories, named, tryAgain } = useTrending(() => category);

/** The heading, and with a category the document title too, name the category shown, once known. */
const heading = computed(() => (named.value === undefined ? 'Trending' : `Trending in ${named.value}`));
usePageTitle(() => (named.value === undefined ? undefined : heading.value));

interface Choice {
	readonly key: string;
	readonly label: string;
	readonly to: RouteLocationRaw;
	readonly current: boolean;
}

/** All, then each of `items`: the one current is the address's, and All only when the address names none. */
const choicesOf = (items: DeepReadonly<Category[]>): Choice[] => [
	{ key: '', label: 'All', to: { name: RouteName.Home }, current: category === undefined },
	...items.map(({ slug, name }) => ({
		key: slug,
		label: name,
		to: { name: RouteName.Home, query: { category: slug } },
		current: slug === category,
	})),
];

const choices = computed(() =>
	categories.value.status === 'ready' ? choicesOf(categories.value.data.items) : undefined,
);
const now = new Date();
</script>

<template>
	<section class="home" aria-labelledby="home-title">
		<h1 id="home-title">{{ heading }}</h1>
		<QueryChoices v-if="choices" label="Categories" :choices="choices" />
		<p v-if="state.status === 'loading'" role="status">Loading trending videos…</p>
		<div v-else-if="state.status === 'error'" class="notice" role="alert">
			<p>{{ failureMessage('Trending videos could not be loaded', state.error) }}</p>
			<button type="button" @click="tryAgain">Try again</button>
		</div>
		<template v-else>
			<!-- A shared link to a category the page can't tell apart says so, rather than passing all of trending off as it. -->
			<p v-if="state.data.shown.kind === 'unknown'" class="notice" role="status">
				There's no category called “{{ category }}”. Showing all of trending.
			</p>
			<div v-else-if="state.data.shown.kind === 'unavailable'" class="notice" role="status">
				<p>Categories couldn't be loaded, so this is all of trending.</p>
				<button type="button" @click="tryAgain">Try again</button>
			</div>
			<p v-if="state.data.feed.items.length === 0">
				{{ named === undefined ? 'Nothing is trending yet. Check back soon.' : `Nothing in ${named} is trending yet.` }}
			</p>
			<ul v-else class="video-grid" role="list">
				<li v-for="item in state.data.feed.items" :key="item.videoId">
					<VideoCard :item="item" :now="now" />
				</li>
			</ul>
		</template>
	</section>
</template>
