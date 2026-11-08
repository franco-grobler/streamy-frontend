<script setup lang="ts">
import { computed } from 'vue';

import type { Channel } from '@/api/types';
import SubscribeButton from '@/components/SubscribeButton.vue';
import { formatJoined } from '@/lib/format';
import { webUrl } from '@/lib/web-url';

const { channel } = defineProps<{ channel: Channel }>();

/** The channel's links that go to web pages; any other kind is left out rather than linked. */
const links = computed(() => {
	const web: { readonly title: string; readonly href: string }[] = [];
	for (const { title, url } of channel.links ?? []) {
		const href = webUrl(url);
		if (href !== undefined) {
			web.push({ title, href });
		}
	}
	return web;
});
</script>

<template>
	<header class="channel-header">
		<img v-if="channel.bannerUrl" class="banner" :src="channel.bannerUrl" alt="" />
		<div class="identity">
			<img v-if="channel.avatarUrl" class="avatar avatar-large" :src="channel.avatarUrl" alt="" />
			<div class="names">
				<h1 id="channel-title">{{ channel.title }}</h1>
				<p class="facts secondary">
					<span>{{ channel.handle }}</span>
					<span>{{ formatJoined(channel.createdAt) }}</span>
				</p>
			</div>
		</div>
		<SubscribeButton :channel-id="channel.id" />
		<p v-if="channel.description" class="description as-typed">{{ channel.description }}</p>
		<ul v-if="links.length > 0" class="links facts" role="list">
			<li v-for="link in links" :key="link.href">
				<!-- The owner's links: followed in the same tab, and vouched for by nobody. -->
				<a :href="link.href" rel="nofollow ugc noopener">{{ link.title }}</a>
			</li>
		</ul>
	</header>
</template>

<style scoped>
.channel-header {
	display: grid;
	gap: var(--space-4);
}

.banner {
	inline-size: 100%;
	aspect-ratio: var(--ratio-banner);
	border-radius: var(--radius-media);
	object-fit: cover;
}

.identity {
	display: flex;
	align-items: center;
	gap: var(--space-4);
}
</style>
