<script setup lang="ts">
import PagedList from '@/components/PagedList.vue';
import VideoCard from '@/components/VideoCard.vue';
import type { Pages } from '@/composables/use-pages';
import type { VideoCardItem } from '@/lib/video-cards';

const { pages, noun } = defineProps<{
	/** The videos, a page at a time, as usePages loads them. */
	pages: Pages<VideoCardItem>;
	/** What the videos are, in the plural, for the list's messages ("Show more videos"). */
	noun: string;
}>();

const slots = defineSlots<{
	/** What to say when there are no videos; "No {noun} yet." by default. */
	empty?: () => unknown;
}>();

const now = new Date();
</script>

<template>
	<PagedList :pages="pages" :noun="noun" grid>
		<template #item="{ item }">
			<VideoCard :item="item" :now="now" />
		</template>
		<template v-if="slots.empty" #empty>
			<slot name="empty" />
		</template>
	</PagedList>
</template>
