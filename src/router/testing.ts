import { createMemoryHistory, type Router } from 'vue-router';

import { createAppRouter } from '@/router';

/** The app's router over an in-memory history, for tests that render links or navigate. */
export const memoryRouter = (): Router => createAppRouter(createMemoryHistory());
