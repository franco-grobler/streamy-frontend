<script setup lang="ts">
import { useApi } from '@/api/plugin';
import VideoCard from '@/components/VideoCard.vue';
import { useAsync } from '@/composables/use-async';

const api = useApi();
const { state, reload } = useAsync(async () => api.feed.getTrendingFeed());
const now = new Date();
</script>

<template>
	<section class="home" aria-labelledby="home-title">
		<h1 id="home-title">Trending</h1>
		<p v-if="state.status === 'loading'" role="status">Loading trending videos…</p>
		<div v-else-if="state.status === 'error'" class="failure" role="alert">
			<p>Trending videos could not be loaded. Check your connection and try again.</p>
			<button type="button" @click="reload">Try again</button>
		</div>
		<p v-else-if="state.data.items.length === 0">Nothing is trending yet. Check back soon.</p>
		<ul v-else class="video-grid" role="list">
			<li v-for="item in state.data.items" :key="item.videoId">
				<VideoCard :item="item" :now="now" />
			</li>
		</ul>
	</section>
</template>

<style scoped>
.failure {
	display: grid;
	gap: var(--space-3);
	justify-items: start;
}

.video-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--card-min-inline)), 1fr));
	gap: var(--space-8) var(--space-6);
}
</style>
