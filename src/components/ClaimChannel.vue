<script setup lang="ts">
import { shallowRef } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { isNotFound } from '@/api/api-error';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';
import { asHandle } from '@/lib/channel-handle';
import { CHANNEL_FIELDS } from '@/lib/fields';
import { RouteName } from '@/router/routes';

const { userId, claim } = defineProps<{
	/** The signed-in viewer. */
	userId: string;
	/** Takes the channel with a handle as the viewer's own; rejects as the API answers. */
	claim: (userId: string, handle: string) => Promise<void>;
}>();

const studio = useRouter().resolve({ name: RouteName.Studio }).fullPath;

const handle = shallowRef('');
const { fields, against, describe, clear } = useFieldErrors('Your channel could not be looked up');

const report = (error: unknown): string | undefined => {
	if (isNotFound(error)) {
		against('handle', 'No channel has that handle.');
		return undefined;
	}
	return describe(error);
};

const { pending, problem, submit } = useSubmission(async () => {
	clear();
	await claim(userId, asHandle(handle.value));
}, report);
</script>

<template>
	<!-- The API cannot say which channel is someone's: it is remembered on this device once named or created here. -->
	<section class="claim-channel" aria-labelledby="claim-title">
		<h2 id="claim-title">Which channel is yours?</h2>
		<p>Give your channel's handle, and this browser will remember it.</p>
		<SubmitForm
			label="Use this channel"
			busy-label="Looking up your channel…"
			:pending="pending"
			:problem="problem"
			@submit="submit"
		>
			<TextField
				v-model="handle"
				label="Your channel's handle"
				hint="Such as @coldwaterclub."
				:input="CHANNEL_FIELDS.handle"
				:errors="fields['handle']"
			/>
		</SubmitForm>
		<p>
			No channel yet?
			<RouterLink :to="{ name: RouteName.CreateChannel, query: { next: studio } }">Create your channel</RouterLink>
		</p>
	</section>
</template>

<style scoped>
.claim-channel {
	display: grid;
	gap: var(--space-4);
	max-inline-size: var(--form-max-inline);
}
</style>
