import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@/styles/tokens.css';
import '@/styles/reset.css';
import '@/styles/base.css';
import { createApp } from 'vue';

import App from '@/App.vue';
import { createAppRouter } from '@/router';

createApp(App).use(createAppRouter()).mount('#app');
