<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import SaveTargets from '@/components/SaveTargets.vue';
import { signInLocation } from '@/router/locations';
import { useSession } from '@/session/plugin';

const { videoId } = defineProps<{ videoId: string }>();

const session = useSession();
const route = useRoute();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const heading = useTemplateRef<HTMLHeadingElement>('heading');
/** Whether the dialog is open: its playlists are read each time it opens, so they are current. */
const open = shallowRef(false);

// The heading takes focus as the dialog opens, so reading starts at the top, not on Done while the list loads.
const show = (): void => {
	open.value = true;
	dialog.value?.showModal();
	heading.value?.focus();
};

const hide = (): void => {
	dialog.value?.close();
};
</script>

<template>
	<!-- Saving needs an account: signed out, Save goes to sign in, and comes back. -->
	<RouterLink v-if="!session.signedIn.value" class="control" :to="signInLocation(route.fullPath)">Save</RouterLink>
	<template v-else>
		<button type="button" aria-haspopup="dialog" @click="show">Save</button>
		<!-- A modal dialog: the page behind it is out of reach, and Escape closes it, as Done does. -->
		<dialog ref="dialog" class="save-dialog popup" aria-labelledby="save-title" @close="open = false">
			<h2 id="save-title" ref="heading" class="dialog-title" tabindex="-1">Save to…</h2>
			<SaveTargets v-if="open" :video-id="videoId" />
			<button type="button" class="done quiet" @click="hide">Done</button>
		</dialog>
	</template>
</template>

<style scoped>
.save-dialog {
	inline-size: min(100%, var(--form-max-inline));
	gap: var(--space-4);
	padding: var(--space-6);
}

.save-dialog[open] {
	display: grid;
}

.save-dialog::backdrop {
	background-color: var(--color-scrim);
}

.dialog-title {
	font-size: var(--text-xl);
}

/* Focused to start the reading there, as the page's main is after a navigation; it is not a control. */
.dialog-title:focus {
	outline: none;
}

.done {
	justify-self: end;
}
</style>
