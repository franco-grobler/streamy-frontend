import { zCreateTokenBody } from '@/api/generated/zod.gen';

/**
 * Whether the API would check these credentials at all. A username or password outside what it accepts (a password
 * shorter than it allows, say) can match no account, so a caller can say so without asking.
 */
export const couldBeCredentials = (username: string, password: string): boolean =>
	zCreateTokenBody.safeParse({ username, password }).success;
