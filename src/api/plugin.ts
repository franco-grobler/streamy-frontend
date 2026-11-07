import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { provided } from '@/lib/provided';

const api = provided<StreamyApi>('Api');

/** Provides the StreamyApi to every component of the app it is installed in. */
export const createApiPlugin = api.plugin;

/** The app's StreamyApi, from a component's setup. */
export const useApi = api.use;
