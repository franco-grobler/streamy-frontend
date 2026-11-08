import { AppApi } from '@/api/app-api';
import { type ApiClientOptions, createApiClient } from '@/api/client';

/** The Streamy API, every domain sharing one client. */
export const createStreamyApi = (options: ApiClientOptions): AppApi => new AppApi(createApiClient(options));
