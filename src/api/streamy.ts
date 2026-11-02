import { type ApiClientOptions, createApiClient } from '@/api/client';
import { StreamyApi } from '@/api/domains/streamy-api.gen';

/** The Streamy API, every domain sharing one client. */
export const createStreamyApi = (options: ApiClientOptions): StreamyApi => new StreamyApi(createApiClient(options));
