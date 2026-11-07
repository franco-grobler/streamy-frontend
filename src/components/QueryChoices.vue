<script setup lang="ts">
import { type RouteLocationRaw, RouterLink } from 'vue-router';

const { label, choices } = defineProps<{
	/** What the choices are between, for screen readers. */
	label: string;
	/** Each choice, where it goes, and whether it is the one shown. */
	choices: readonly {
		readonly key: string;
		readonly label: string;
		readonly to: RouteLocationRaw;
		readonly current: boolean;
	}[];
}>();
</script>

<template>
	<nav class="choices" :aria-label="label">
		<!-- Custom, as RouterLink ignores the query in saying which link is current, and these choices share a path. -->
		<RouterLink v-for="choice in choices" :key="choice.key" v-slot="{ href, navigate }" custom :to="choice.to">
			<a class="choice" :href="href" :aria-current="choice.current ? 'page' : undefined" @click="navigate">
				{{ choice.label }}
			</a>
		</RouterLink>
	</nav>
</template>
