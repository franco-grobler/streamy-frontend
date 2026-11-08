<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { RouterLink } from 'vue-router';

import type { Channel } from '@/api/types';
import ChannelBranding from '@/components/ChannelBranding.vue';
import ChannelDetailsForm from '@/components/ChannelDetailsForm.vue';
import PageProblem from '@/components/PageProblem.vue';
import { useOwnChannel } from '@/composables/use-own-channel';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { RouteName } from '@/router/routes';

const { state, reload } = useOwnChannel();

// The channel as last saved: what the API answered to an edit, over what it loaded.
const saved = shallowRef<DeepReadonly<Channel>>();
const channel = computed(() => saved.value ?? (state.value.status === 'ready' ? state.value.data.channel : undefined));
const save = (edited: DeepReadonly<Channel>): void => {
	saved.value = edited;
};
</script>

<template>
	<PageProblem v-if="state.status === 'error'" thing="channel" :error="state.error" @retry="reload" />
	<section v-else class="studio-channel form-page form-sections" aria-labelledby="studio-channel-title">
		<RouterLink class="secondary" :to="{ name: RouteName.Studio }">Back to the studio</RouterLink>
		<h1 id="studio-channel-title">Channel settings</h1>
		<template v-if="channel">
			<ChannelDetailsForm :key="channel.id" :channel="channel" @saved="save" />
			<ChannelBranding :channel="channel" @saved="save" />
		</template>
		<p v-else-if="state.status === 'loading'" role="status">Loading your channel…</p>
		<p v-else>
			The studio does not know your channel yet.
			<RouterLink :to="{ name: RouteName.Studio }">Tell it which one is yours</RouterLink>, then come back.
		</p>
	</section>
</template>
