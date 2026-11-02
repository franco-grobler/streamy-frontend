import type { InjectionKey, Plugin } from 'vue';

import type { StreamyApi } from '@/api/domains/streamy-api.gen';

/** Where the app provides its StreamyApi; components read it through `useApi()`. */
export const API_KEY: InjectionKey<StreamyApi> = Symbol('StreamyApi');

/** Provides `api` to every component of the app it is installed in. */
export const createApiPlugin = (api: StreamyApi): Plugin => ({
	install: (app) => {
		app.provide(API_KEY, api);
	},
});
