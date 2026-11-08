/** Remembered for the page load where local storage is refused (some private windows). */
const unstored = new Map<string, string>();

const keyFor = (userId: string): string => `streamy.own-channel.${userId}`;

/*
 * Which channel is a viewer's own, as this device remembers it. The API does not say: the profile carries no channel,
 * and there is no "my channel" request. A channel is remembered when it is created here, or when the viewer names it.
 */

/** The channel this device remembers as `userId`'s own, if any. */
export const rememberedChannel = (userId: string): string | undefined => {
	try {
		return localStorage.getItem(keyFor(userId)) ?? unstored.get(userId);
	} catch {
		return unstored.get(userId);
	}
};

/** Remembers `channelId` as `userId`'s own channel. */
export const rememberChannel = (userId: string, channelId: string): void => {
	try {
		localStorage.setItem(keyFor(userId), channelId);
	} catch {
		unstored.set(userId, channelId);
	}
};

/** Forgets which channel is `userId`'s own, as when it no longer exists. */
export const forgetChannel = (userId: string): void => {
	unstored.delete(userId);
	try {
		localStorage.removeItem(keyFor(userId));
	} catch {
		// Nothing was kept there to forget.
	}
};
