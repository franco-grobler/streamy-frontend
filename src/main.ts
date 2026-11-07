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
import { createSession } from '@/session/create';
import { createSessionPlugin } from '@/session/plugin';

const config = readConfig(import.meta.env);

// Requests carry the session's access token, and a 401 renews it once through the session.
const session = createSession(config.apiBaseUrl);
const api = createStreamyApi({ baseUrl: config.apiBaseUrl, accessToken: session.accessToken, fetch: session.fetch });

createApp(App)
	.use(createAppRouter(undefined, session))
	.use(createApiPlugin(api))
	.use(createSessionPlugin(session))
	.mount('#app');
