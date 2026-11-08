<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { RouteName } from '@/router/routes';
</script>

<template>
	<p>
		The studio does not know your channel yet.
		<RouterLink :to="{ name: RouteName.Studio }">Tell it which one is yours</RouterLink>, then come back.
	</p>
</template>
