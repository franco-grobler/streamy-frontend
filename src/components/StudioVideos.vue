<script setup lang="ts">
import PagedList from '@/components/PagedList.vue';
import StudioVideoRow from '@/components/StudioVideoRow.vue';
import { useApiPages } from '@/composables/use-api-pages';
import { everyVideo } from '@/lib/channel-lists';

const { channelId } = defineProps<{ channelId: string }>();

// Without a status, the channel's owner is given every video: drafts and those processing as well as published.
const pages = useApiPages(() => channelId, everyVideo);
const now = new Date();
</script>

<template>
	<section class="studio-videos" aria-labelledby="studio-videos-title">
		<h2 id="studio-videos-title">Your videos</h2>
		<PagedList :pages="pages" noun="videos">
			<template #item="{ item }">
				<StudioVideoRow :video="item" :now="now" />
			</template>
			<template #empty>You haven't uploaded a video yet.</template>
		</PagedList>
	</section>
</template>

<style scoped>
.studio-videos {
	display: grid;
	gap: var(--space-4);
}
</style>
