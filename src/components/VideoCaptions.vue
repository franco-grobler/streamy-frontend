<script setup lang="ts">
import { useApi } from '@/api/plugin';
import AddCaption from '@/components/AddCaption.vue';
import CaptionTrack from '@/components/CaptionTrack.vue';
import LoadFailure from '@/components/LoadFailure.vue';
import { useAsync } from '@/composables/use-async';

const { videoId } = defineProps<{
	/** The video whose caption tracks are listed and changed. */
	videoId: string;
}>();

const api = useApi();
const { state, reload } = useAsync(async () => api.video.listCaptions(videoId));
</script>

<template>
	<section class="captions" aria-labelledby="captions-title">
		<h2 id="captions-title">Captions</h2>
		<p v-if="state.status === 'loading'" role="status">Loading the caption tracks…</p>
		<LoadFailure v-else-if="state.status === 'error'" what="The caption tracks" :error="state.error" @retry="reload" />
		<ul v-else-if="state.data.items.length > 0" class="tracks">
			<CaptionTrack
				v-for="track in state.data.items"
				:key="track.language"
				:video-id="videoId"
				:track="track"
				@changed="reload"
			/>
		</ul>
		<p v-else class="secondary">No caption tracks yet.</p>
		<AddCaption :video-id="videoId" @added="reload" />
	</section>
</template>

<style scoped>
.tracks {
	display: grid;
	gap: var(--space-4);
}
</style>
