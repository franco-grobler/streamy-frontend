<script setup lang="ts">
import { onMounted, useId, useTemplateRef, watch } from 'vue';

const { title } = defineProps<{
	/** The dialog's heading, which names it. */
	title: string;
}>();

/** Whether the dialog is open. Escape, or anything in the dialog that sets it false, closes it. */
const open = defineModel<boolean>('open', { required: true });

defineSlots<{
	/** What the dialog holds: there only while it is open, so it is current each time. */
	default: () => unknown;
	/** The buttons at its foot, such as Done. */
	actions?: () => unknown;
}>();

const titleId = useId();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const heading = useTemplateRef<HTMLHeadingElement>('heading');

/** Opened, the heading takes focus, so reading starts at the top rather than on a button while the content loads. */
const show = (isOpen: boolean): void => {
	if (isOpen) {
		dialog.value?.showModal();
		heading.value?.focus();
	} else {
		dialog.value?.close();
	}
};

watch(open, show);
// A dialog mounted already open opens once its element is there: an immediate watch would run before it is.
onMounted(() => {
	show(open.value);
});
</script>

<template>
	<!-- A modal dialog: the page behind it is out of reach while it is open. -->
	<dialog ref="dialog" class="modal-dialog popup" :aria-labelledby="titleId" @close="open = false">
		<h2 :id="titleId" ref="heading" class="dialog-title" tabindex="-1">{{ title }}</h2>
		<slot v-if="open" />
		<div class="actions cluster">
			<slot name="actions" />
		</div>
	</dialog>
</template>

<style scoped>
.modal-dialog {
	inline-size: min(100%, var(--form-max-inline));
	gap: var(--space-4);
	padding: var(--space-6);
}

.modal-dialog[open] {
	display: grid;
}

.modal-dialog::backdrop {
	background-color: var(--color-scrim);
}

.dialog-title {
	font-size: var(--text-xl);
}

/* Focused to start the reading there, as the page's main is after a navigation; it is not a control. */
.dialog-title:focus {
	outline: none;
}

.actions {
	justify-content: end;
	gap: var(--space-3);
}
</style>
