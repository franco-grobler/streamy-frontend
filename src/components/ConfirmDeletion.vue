<script setup lang="ts">
import ModalDialog from '@/components/ModalDialog.vue';

const { title, confirmLabel, pending, problem } = defineProps<{
	/** The question the dialog asks, such as "Delete your comment?". */
	title: string;
	/** What the button that goes ahead says, such as "Delete playlist". */
	confirmLabel: string;
	/** Whether the deletion is under way: the button says so, and does nothing more. */
	pending: boolean;
	/** Why the deletion failed, said above the buttons. */
	problem?: string | undefined;
}>();

/** Whether the dialog is open. */
const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{ confirm: [] }>();

defineSlots<{
	/** What deleting takes away, and what it leaves. */
	default: () => unknown;
}>();
</script>

<template>
	<!-- Deleting cannot be undone, so it is asked in a dialog, with keeping it the first choice. -->
	<ModalDialog v-model:open="open" :title="title">
		<slot />
		<p v-if="problem" class="form-problem" role="alert">{{ problem }}</p>
		<template #actions>
			<button type="button" class="quiet keep" @click="open = false">Keep it</button>
			<button type="button" class="confirm" :aria-disabled="pending" @click="emit('confirm')">
				{{ pending ? 'Deleting…' : confirmLabel }}
			</button>
		</template>
	</ModalDialog>
</template>
