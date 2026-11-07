import { createStreamyApi } from '@/api/streamy';
import { Session } from '@/session/session';
import { browserTokenStore } from '@/session/token-store';

/** The app's session: token calls through their own client, which sends no token, and tokens kept in the browser. */
export const createSession = (baseUrl: string): Session =>
	new Session(createStreamyApi({ baseUrl }).authentication, browserTokenStore());
