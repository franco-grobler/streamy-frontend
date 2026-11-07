<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import { formatSubscribers } from '@/lib/format';
import { RouteName } from '@/router/routes';

const { id, handle, title, avatarUrl, subscribers } = defineProps<{
	id: string;
	handle?: string | undefined;
	title: string;
	avatarUrl?: string | undefined;
	subscribers?: number | undefined;
}>();

/** The channel's page: by its handle when the result has one, else by its id, which resolves to the handle. */
const location = computed(() =>
	handle === undefined
		? { name: RouteName.ChannelById, params: { id } }
		: { name: RouteName.Channel, params: { handle } },
);
</script>

<template>
	<!-- A channel among video cards: its avatar where a thumbnail would be, so the grid's rows stay even. -->
	<article class="channel-card card linked-card">
		<div class="portrait well">
			<img v-if="avatarUrl" class="portrait-avatar" :src="avatarUrl" alt="" loading="lazy" />
			<span v-else class="portrait-avatar initial" aria-hidden="true">{{ title.charAt(0) }}</span>
		</div>
		<div class="card-text">
			<h2 class="card-title">
				<RouterLink class="card-link plain-link" :to="location">{{ title }}</RouterLink>
			</h2>
			<p class="facts secondary">
				<span v-if="handle">{{ handle }}</span>
				<span v-if="subscribers !== undefined">{{ formatSubscribers(subscribers) }}</span>
			</p>
		</div>
	</article>
</template>

<style scoped>
.portrait {
	display: grid;
	place-items: center;
	aspect-ratio: var(--ratio-video);
}

.portrait-avatar {
	inline-size: var(--channel-portrait-inline);
	aspect-ratio: 1;
	border-radius: var(--radius-pill);
}

/* Its initial stands on the card's surface, apart from the well around it: a blank well reads as a broken image. */
.portrait-avatar.initial {
	background-color: var(--color-surface);
	font-size: var(--text-3xl);
}
</style>
