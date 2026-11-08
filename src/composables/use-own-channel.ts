import type { Ref } from 'vue';

import { isNotFound } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import type { Channel } from '@/api/types';
import { type AsyncState, useAsync } from '@/composables/use-async';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { forgetChannel, rememberChannel, rememberedChannel } from '@/lib/remembered-channels';
import { useSession } from '@/session/plugin';

/** Who the viewer is, and which channel this device knows as theirs: none until it is created here or named. */
/** What each part of the channel settings page takes: the channel as it now stands. */
export interface ChannelEditorProps {
	readonly channel: DeepReadonly<Channel>;
}

/** What a part of the channel settings page says: the channel as its change left it. */
export interface ChannelEditorEmits {
	saved: [channel: Channel];
}

interface OwnChannelState {
	readonly userId: string;
	readonly channel: Channel | undefined;
}

export interface OwnChannel {
	/**
	 * Takes the channel with `handle` as the viewer's own on this device. Rejects as the API answers: not found for a
	 * handle no channel has. The API still checks ownership on every change, so naming someone else's only fails later.
	 */
	readonly claim: (userId: string, handle: string) => Promise<void>;
	/** Looks again, as after a failure. */
	readonly reload: () => Promise<void>;
	/** Who the viewer is, and their channel if this device knows it. */
	readonly state: Readonly<Ref<AsyncState<OwnChannelState>>>;
}

/**
 * The signed-in viewer's channel, as this device knows it. The API has no way to ask which channel is someone's (the
 * profile carries none, and there is no "my channel" request), so it is remembered here, per viewer. Nothing can check
 * that a named channel is the viewer's own, which is why the studio says which one it remembers and lets them change
 * it.
 *
 * TODO(franco-grobler/streamy-backend#9): once the API says which channel is the viewer's, ask it instead and drop this
 * remembering, the claim and the forgetting with it.
 */
export const useOwnChannel = (): OwnChannel => {
	const api = useApi();
	const session = useSession();
	/** The channel remembered as `userId`'s, if it still exists: one deleted since is forgotten, so they are asked again. */
	const rememberedOf = async (userId: string): Promise<Channel | undefined> => {
		const channelId = rememberedChannel(userId);
		try {
			return channelId === undefined ? undefined : await api.users.getChannel(channelId);
		} catch (error) {
			if (!isNotFound(error)) {
				throw error;
			}
			forgetChannel(userId);
			return undefined;
		}
	};
	const { state, reload } = useAsync(async (): Promise<OwnChannelState> => {
		await session.ready;
		const { id: userId } = await api.users.getOwnProfile();
		return { userId, channel: await rememberedOf(userId) };
	});
	return {
		state,
		reload,
		claim: async (userId, handle) => {
			const { id } = await api.users.getChannelByHandle(handle);
			rememberChannel(userId, id);
			await reload();
		},
	};
};

/** The request that creates a channel: its handle and title. */
export interface NewChannel {
	readonly handle: string;
	readonly title: string;
}

/**
 * Creates the viewer's channel, which this device then remembers as theirs. Remembering is best effort: if the profile
 * cannot be read, the channel is still made, and the studio asks for its handle instead.
 */
export const useCreateOwnChannel = (): ((channel: NewChannel) => Promise<Channel>) => {
	const api = useApi();
	return async (request) => {
		const channel = await api.users.createChannel(request);
		try {
			const { id } = await api.users.getOwnProfile();
			rememberChannel(id, channel.id);
		} catch {
			// Asked for by handle in the studio instead.
		}
		return channel;
	};
};
