import { provided } from '@/lib/provided';
import type { Session } from '@/session/session';

const session = provided<Session>('Session');

/** Provides the session to every component of the app it is installed in. */
export const createSessionPlugin = session.plugin;

/** The app's session, from a component's setup: who is signed in, and how to sign in and out. */
export const useSession = session.use;
