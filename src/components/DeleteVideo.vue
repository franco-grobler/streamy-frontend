<script setup lang="ts">
import { useRouter } from 'vue-router';

import { useApi } from '@/api/plugin';
import type { Video } from '@/api/types';
import ConfirmDeletion from '@/components/ConfirmDeletion.vue';
import { unlessGone, failureMessage, useDeletion } from '@/composables/use-form';
import { useOwnerOnly } from '@/composables/use-studio-video';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { RouteName } from '@/router/routes';

const { video } = defineProps<{
	/** The video that may be deleted. */
	video: DeepReadonly<Video>;
}>();

const api = useApi();
const ownerOnly = useOwnerOnly();
const router = useRouter();

const { asking, pending, problem, submit } = useDeletion(
	(error) => failureMessage('The video could not be deleted', error),
	async () => {
		// One already gone (deleted in another tab, say) is as good as deleted.
		await unlessGone(async () => ownerOnly(async () => api.video.deleteVideo(video.id)));
		await router.replace({ name: RouteName.Studio });
	},
);
</script>

<template>
	<section class="delete" aria-labelledby="delete-title">
		<h2 id="delete-title">Delete</h2>
		<p class="secondary">Deleting a video takes it down everywhere. It cannot be undone.</p>
		<button type="button" class="opener" aria-haspopup="dialog" @click="asking = true">Delete video…</button>
		<ConfirmDeletion
			v-model:open="asking"
			:title="`Delete “${video.title}”?`"
			confirm-label="Delete video"
			:pending="pending"
			:problem="problem"
			@confirm="submit"
		>
			<p>Its views, comments and captions go with it, and it cannot be brought back.</p>
		</ConfirmDeletion>
	</section>
</template>

<style scoped>
.delete {
	gap: var(--space-3);
}

.opener {
	justify-self: start;
}
</style>
