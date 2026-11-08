import { inject, type InjectionKey, provide, type ShallowRef, shallowRef, watch } from 'vue';

import type { OwnProfile } from '@/api/types';
import { useSession } from '@/session/plugin';

/** The profile as the viewer last saved it in this visit, if they have. */
type SavedProfile = ShallowRef<OwnProfile | undefined>;

const SAVED_PROFILE: InjectionKey<SavedProfile> = Symbol('SavedProfile');

const unsaved = (): SavedProfile => shallowRef<OwnProfile>();

/**
 * Starts the record of the profile the viewer saves below this component, forgotten when they sign out. Whatever shows
 * the profile prefers it to the one it loaded, so an edit shows everywhere at once, not after a reload.
 */
export const provideSavedProfile = (): void => {
	const session = useSession();
	const saved = unsaved();
	// Whoever signs in next, the profile saved so far was someone else's, or theirs before they signed out.
	watch(session.signedIn, () => {
		saved.value = undefined;
	});
	provide(SAVED_PROFILE, saved);
};

/** The profile as last saved, as recorded above this component; none outside the app. */
export const useSavedProfile = (): SavedProfile => inject(SAVED_PROFILE, unsaved, true);
