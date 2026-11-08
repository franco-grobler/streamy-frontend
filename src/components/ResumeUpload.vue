<script setup lang="ts">
import { useTemplateRef } from 'vue';

import type { VideoUpload } from '@/composables/use-video-upload';
import { pendingUpload } from '@/lib/pending-uploads';

const { videoId, problem, carryOn } = defineProps<{
	/** The video whose upload this device started, to carry on. */
	videoId: string;
	/** Why it could not be carried on, if it could not. */
	problem?: string | undefined;
	carryOn: VideoUpload['resume'];
}>();

// A browser cannot keep the file itself, only enough of it to know it again: it has to be chosen once more.
const pending = pendingUpload(videoId);
const input = useTemplateRef<HTMLInputElement>('again');

const chooseAgain = async (): Promise<void> => {
	const file = input.value?.files?.item(0);
	if (pending && file) {
		await carryOn(videoId, pending, file);
	}
};
</script>

<template>
	<div class="notice">
		<p v-if="pending">Choose {{ pending.name }} again to carry on uploading it.</p>
		<p v-else>This browser has no unfinished upload of that video.</p>
		<p v-if="problem" role="alert">{{ problem }}</p>
		<input
			v-if="pending"
			ref="again"
			class="field"
			type="file"
			accept="video/*"
			aria-label="The file to carry on uploading"
			@change="chooseAgain"
		/>
	</div>
</template>
