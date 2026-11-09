import { inject, type InjectionKey, provide } from 'vue';

import { isNoSuch } from '@/api/api-error';
import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { useApi } from '@/api/plugin';
import type { Channel } from '@/api/types';
import { type AsyncResource, useAsync } from '@/composables/use-async';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { useSession } from '@/session/plugin';

/** What each part of the channel settings page takes: the channel as it now stands. */
export interface ChannelEditorProps {
	readonly channel: DeepReadonly<Channel>;
}

/** What a part of the channel settings page says: the channel as its change left it. */
export interface ChannelEditorEmits {
	saved: [channel: Channel];
}

/** The signed-in viewer's channel, as the API says: none when they have yet to create one, or nobody is signed in. */
type OwnChannel = AsyncResource<Channel | undefined>;

const OWN_CHANNEL: InjectionKey<OwnChannel> = Symbol('OwnChannel');

/**
 * The signed-in viewer's channel; none when the API says they have none, with its 404 problem document. Any other
 * failure is one, a plain-text 404 included: that comes from something on the way (a proxy, or a server older than the
 * request), and says nothing about the viewer.
 */
const ownChannelOf = async (api: StreamyApi): Promise<Channel | undefined> => {
	try {
		return await api.users.getOwnChannel();
	} catch (error) {
		if (isNoSuch(error)) {
			return undefined;
		}
		throw error;
	}
};

/** Asks for the viewer's channel once a kept session is restored, and again whenever who is signed in changes. */
const askForOwnChannel = (): OwnChannel => {
	const api = useApi();
	const session = useSession();
	return useAsync(
		async (): Promise<Channel | undefined> => {
			await session.ready;
			return session.signedIn.value ? ownChannelOf(api) : undefined;
		},
		() => session.signedIn.value,
	);
};

/**
 * Starts asking for the viewer's channel, for everything below this component to share: the account menu, the studio
 * and the comments agree on it, and it is asked for once a visit rather than once a page.
 */
export const provideOwnChannel = (): void => {
	provide(OWN_CHANNEL, askForOwnChannel());
};

/** The viewer's channel, as asked for above this component; asked for here when nothing above does. */
export const useOwnChannel = (): OwnChannel => inject(OWN_CHANNEL, askForOwnChannel, true);

/** The request that creates a channel: its handle and title. */
interface NewChannel {
	readonly handle: string;
	readonly title: string;
}

/**
 * Creates the viewer's channel. It was asked for before it existed, so it is asked for again, and creating it is done
 * once that answer is in: the studio and the account menu have it from the moment the viewer is sent on, rather than
 * loading it first.
 */
export const useCreateOwnChannel = (): ((channel: NewChannel) => Promise<Channel>) => {
	const api = useApi();
	const { reload } = useOwnChannel();
	return async (request) => {
		const channel = await api.users.createChannel(request);
		await reload();
		return channel;
	};
};
