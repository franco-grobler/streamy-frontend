<script setup lang="ts">
import { RouterLink } from 'vue-router';

import { RouteName } from '@/router/routes';
</script>

<template>
	<!-- Restricted mode is one of the viewer's preferences, kept on their account page. -->
	<RouterLink :to="{ name: RouteName.AccountSettings }">Change restricted mode in your preferences</RouterLink>
</template>
