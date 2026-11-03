import { inject, type InjectionKey, type Plugin } from 'vue';

import type { StreamyApi } from '@/api/domains/streamy-api.gen';

/** Where the app provides its StreamyApi; components read it through `useApi()`. */
const API_KEY: InjectionKey<StreamyApi> = Symbol('StreamyApi');

/** Provides `api` to every component of the app it is installed in. */
export const createApiPlugin = (api: StreamyApi): Plugin => ({
	install: (app) => {
		app.provide(API_KEY, api);
	},
});

/** The app's StreamyApi, from a component's setup. */
export const useApi = (): StreamyApi => {
	const api = inject(API_KEY);
	if (api === undefined) {
		throw new Error('useApi() needs the API plugin: install createApiPlugin(api) in the app.');
	}
	return api;
};
