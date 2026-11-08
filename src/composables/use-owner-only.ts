import { useRouter } from 'vue-router';

import { isForbidden } from '@/api/api-error';
import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { useApi } from '@/api/plugin';
import { useNotice } from '@/composables/use-notice';
import { NotYoursError } from '@/lib/not-yours-error';
import { forgetChannel } from '@/lib/remembered-channels';
import { RouteName } from '@/router/routes';

/** Does something only the viewer's own channel may do, as useOwnerOnly says. */
export type OwnerOnly = <Result>(change: () => Promise<Result>) => Promise<Result>;

/** Forgets which channel this browser remembers as the viewer's, as best it can: without the profile, it stays. */
const forgetOwnChannel = async (api: StreamyApi): Promise<void> => {
	try {
		const { id } = await api.users.getOwnProfile();
		forgetChannel(id);
	} catch {
		// The studio then lists the remembered channel's videos again, and the next change refused forgets it.
	}
};

/**
 * For what only the owner of a channel may do in the studio: upload to it, or change its videos. The API answers anyone
 * else with a 403, which means the channel this browser remembers as the viewer's is not theirs. Then `stop` is given
 * the refusal (a NotYoursError) and ends what this was part of, so nothing holds the viewer on the page (an upload
 * under way is stopped), the channel is forgotten, and the viewer is taken back to the studio, which asks which channel
 * is theirs under a notice saying why. What was asked rejects with that NotYoursError.
 */
export const useOwnerOnly = (stop?: (refused: Readonly<NotYoursError>) => void): OwnerOnly => {
	const api = useApi();
	const router = useRouter();
	const notice = useNotice();
	return async (change) => {
		try {
			return await change();
		} catch (error) {
			if (!isForbidden(error)) {
				throw error;
			}
			const refused = new NotYoursError();
			stop?.(refused);
			await forgetOwnChannel(api);
			await router.replace({ name: RouteName.Studio });
			notice.value = refused.message;
			throw refused;
		}
	};
};
