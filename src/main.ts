import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@/styles/tokens.css';
import '@/styles/reset.css';
import '@/styles/base.css';
import { createApp } from 'vue';

import { createApiPlugin } from '@/api/plugin';
import { createStreamyApi } from '@/api/streamy';
import App from '@/App.vue';
import { readConfig } from '@/config';
import { createAppRouter } from '@/router';

const config = readConfig(import.meta.env);

createApp(App)
	.use(createAppRouter())
	.use(createApiPlugin(createStreamyApi({ baseUrl: config.apiBaseUrl })))
	.mount('#app');
