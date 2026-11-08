<script setup lang="ts">
import { shallowRef } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import ModalDialog from '@/components/ModalDialog.vue';
import SaveTargets from '@/components/SaveTargets.vue';
import { signInLocation } from '@/router/locations';
import { useSession } from '@/session/plugin';

const { videoId } = defineProps<{ videoId: string }>();

const session = useSession();
const route = useRoute();
const open = shallowRef(false);
</script>

<template>
	<!-- Saving needs an account: signed out, Save goes to sign in, and comes back. -->
	<RouterLink v-if="!session.signedIn.value" class="control pill" :to="signInLocation(route.fullPath)">Save</RouterLink>
	<template v-else>
		<button type="button" class="pill" aria-haspopup="dialog" @click="open = true">Save</button>
		<ModalDialog v-model:open="open" title="Save to…">
			<SaveTargets :video-id="videoId" />
			<template #actions>
				<button type="button" class="done quiet" @click="open = false">Done</button>
			</template>
		</ModalDialog>
	</template>
</template>
