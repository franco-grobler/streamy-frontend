import { useRoute, useRouter } from 'vue-router';

import { RouteName } from '@/router/routes';
import { useSession } from '@/session/plugin';

/**
 * For what only someone signed in can do, such as liking a video: the check this returns says whether the viewer is
 * signed in, and if not, takes them to sign in, and back to this page afterwards.
 */
export const useSignInFirst = (): (() => boolean) => {
	const session = useSession();
	const route = useRoute();
	const router = useRouter();
	return () => {
		if (session.signedIn.value) {
			return true;
		}
		void router.push({ name: RouteName.SignIn, query: { next: route.fullPath } });
		return false;
	};
};
