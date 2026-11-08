import { inject, type InjectionKey, provide, shallowReactive, watch } from 'vue';

import { useSession } from '@/session/plugin';

/** The channels the viewer posted a comment from in this visit: every comment one of them wrote is the viewer's. */
export type OwnComments = Set<string>;

const OWN_COMMENTS: InjectionKey<OwnComments> = Symbol('OwnComments');

const none = (): OwnComments => shallowReactive(new Set<string>());

/**
 * Starts the record of the channels the viewer posts comments from below this component, forgotten when they sign out.
 * A comment names the channel that wrote it, but the session does not know the viewer's channel: only once they have
 * posted from it in this visit are its comments, older ones included, known to be theirs to edit or delete rather than
 * to report. Until then, after a reload, their own comments offer Report and cannot be edited or deleted here.
 *
 * TODO(franco-grobler/streamy-backend#9): take the viewer's channel from the API once it says, and drop this record.
 */
export const provideOwnComments = (): void => {
	const session = useSession();
	const own = none();
	// Whoever signs in next, the comments posted so far were someone else's, or theirs before they signed out.
	watch(session.signedIn, () => {
		own.clear();
	});
	provide(OWN_COMMENTS, own);
};

/** The viewer's own comments, as recorded above this component; none outside a comments section. */
export const useOwnComments = (): OwnComments => inject(OWN_COMMENTS, none, true);
