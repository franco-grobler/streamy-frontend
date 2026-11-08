<script setup lang="ts">
import { RouterLink } from 'vue-router';

import ModalDialog from '@/components/ModalDialog.vue';
import ResumeUpload from '@/components/ResumeUpload.vue';
import UploadForm from '@/components/UploadForm.vue';
import { useLeaveGuard } from '@/composables/use-leave-guard';
import { useVideoUpload } from '@/composables/use-video-upload';
import { formatPercent } from '@/lib/format';
import { RouteName } from '@/router/routes';

const { resume } = defineProps<{
	/** A video whose upload this device started, to carry on: it is chosen again, as a browser cannot keep it. */
	resume?: string | undefined;
}>();

const { status, progress, problem, start, resume: carryOn, retry, cancel } = useVideoUpload();
// Leaving stops the parts going: the viewer is asked first, and can carry on later from the studio.
const { asking, answer } = useLeaveGuard(() => status.value === 'uploading');
</script>

<template>
	<section class="studio-upload form-page" aria-labelledby="upload-title">
		<h1 id="upload-title">{{ resume === undefined ? 'Upload a video' : 'Carry on uploading' }}</h1>
		<template v-if="status === 'choosing' || status === 'creating'">
			<UploadForm v-if="resume === undefined" :pending="status === 'creating'" :problem="problem" @upload="start" />
			<ResumeUpload v-else :video-id="resume" :problem="problem" :carry-on="carryOn" />
		</template>
		<div v-else-if="status === 'uploading'" class="notice">
			<progress :value="progress" max="1" aria-labelledby="upload-title">{{ formatPercent(progress) }}</progress>
			<p>{{ formatPercent(progress) }} uploaded. Keep this page open until it's done.</p>
			<button type="button" class="quiet" @click="cancel">Cancel upload</button>
		</div>
		<div v-else-if="status === 'failed'" class="notice" role="alert">
			<p>{{ problem }}</p>
			<button type="button" @click="retry">Try again</button>
		</div>
		<div v-else class="notice" role="status">
			<p v-if="status === 'done'">Uploaded. It's being processed, and your studio shows how far it has got.</p>
			<p v-else>Upload cancelled. The draft stays in your studio.</p>
			<RouterLink :to="{ name: RouteName.Studio }">Back to the studio</RouterLink>
		</div>
		<ModalDialog v-model:open="asking" title="Leave while uploading?">
			<p>
				The upload stops if you leave this page. You can carry on later from your studio, by choosing the same file.
			</p>
			<template #actions>
				<button type="button" class="quiet" @click="answer(false)">Keep uploading</button>
				<button type="button" class="leave" @click="answer(true)">Leave</button>
			</template>
		</ModalDialog>
	</section>
</template>

<style scoped>
.studio-upload {
	gap: var(--space-6);
}

progress {
	inline-size: 100%;
	accent-color: var(--color-accent);
}
</style>
