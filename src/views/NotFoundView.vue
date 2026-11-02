<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { RouteName } from '@/router/routes';
</script>

<template>
	<section class="not-found">
		<h1>Page not found</h1>
		<p>The page you were looking for does not exist.</p>
		<RouterLink :to="{ name: RouteName.Home }">Go to the home page</RouterLink>
	</section>
</template>
