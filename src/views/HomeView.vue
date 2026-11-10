<script setup lang="ts">
import { computed, shallowRef } from 'vue';

import HomeFeed from '@/components/HomeFeed.vue';
import QueryChoices from '@/components/QueryChoices.vue';
import TrendingVideos from '@/components/TrendingVideos.vue';
import { usePageTitle } from '@/composables/use-page-title';
import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

const { feed = 'for-you', category } = defineProps<{
	/** The feed a signed-in viewer chose; someone signed out sees what is trending either way. */
	feed?: 'for-you' | 'trending';
	/** The slug of the category trending is narrowed to, from the address; every category when absent. */
	category?: string | undefined;
}>();

const session = useSession();
const forYou = computed(() => session.signedIn.value && feed === 'for-you');

/** Trending in every category: the home page itself for someone signed out, the Trending feed for someone signed in. */
const allTrending = computed(() =>
	session.signedIn.value ? { name: RouteName.Home, query: { feed: 'trending' } } : { name: RouteName.Home },
);

/*
 * Links, not tabs: each feed has its own address, so the back button and a shared link both work. They share the home
 * page's path, which is what QueryChoices is for.
 */
const feeds = computed(() => [
	{ key: 'for-you', label: 'For you', to: { name: RouteName.Home }, current: forYou.value },
	{
		key: 'trending',
		label: 'Trending',
		to: { name: RouteName.Home, query: { feed: 'trending' } },
		current: !forYou.value,
	},
]);

/** The category trending shows, by name, once known: the heading and the document title say it. */
const named = shallowRef<string>();
const heading = computed(() => {
	if (forYou.value) {
		return 'For you';
	}
	return named.value === undefined ? 'Trending' : `Trending in ${named.value}`;
});
usePageTitle(() => (forYou.value || named.value === undefined ? undefined : heading.value));
</script>

<template>
	<section class="home" aria-labelledby="home-title">
		<h1 id="home-title">{{ heading }}</h1>
		<QueryChoices v-if="session.signedIn.value" label="Feeds" :choices="feeds" />
		<HomeFeed v-if="forYou" />
		<TrendingVideos
			v-else
			v-model:named="named"
			:category="category"
			:all-trending="allTrending"
			:popular-when-empty="!session.signedIn.value"
		/>
	</section>
</template>
