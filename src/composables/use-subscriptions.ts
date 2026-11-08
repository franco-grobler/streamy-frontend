import { effectScope, inject, type InjectionKey, provide, shallowRef, watch } from 'vue';

import { useApi } from '@/api/plugin';
import { readSubscribedChannels, type SubscribedChannels, type SubscriptionCalls } from '@/lib/subscriptions';
import { useSession } from '@/session/plugin';
import type { Session } from '@/session/session';

/** Whether the viewer subscribes to a channel: yes, no, `unknown` when that can't be told, or undefined until read. */
export type Subscribed = boolean | 'unknown' | undefined;

export interface Subscriptions {
	readonly subscribedTo: (channelId: string) => Subscribed;
	/** Takes in a change the viewer made, so every button for that channel shows it. */
	readonly record: (channelId: string, subscribed: boolean) => void;
}

/** What is known: the channels read, `failed` when they could not be, or nothing yet. */
type Known = SubscribedChannels | 'failed' | undefined;

const stores = new WeakMap<Session, Subscriptions & { readonly retryIfFailed: () => void }>();

/** Whether `known` says the viewer subscribes to `channelId`. */
const lookUp = (known: Known, channelId: string): Subscribed => {
	if (typeof known !== 'object') {
		// Not read yet, it isn't known; a read that failed can't tell.
		return known === 'failed' ? 'unknown' : known;
	}
	if (known.channelIds.has(channelId)) {
		return true;
	}
	return known.complete ? false : 'unknown';
};

/** The viewer's subscribed channels, or `failed` when they could not be read. */
const readOrFail = async (calls: SubscriptionCalls): Promise<SubscribedChannels | 'failed'> => {
	try {
		return await readSubscribedChannels(calls);
	} catch {
		return 'failed';
	}
};

/** The viewer's subscriptions for `session`, read again whenever they sign in or out. */
const createStore = (
	session: Session,
	calls: SubscriptionCalls,
): Subscriptions & { readonly retryIfFailed: () => void } => {
	const known = shallowRef<Known>();
	/** What the viewer changed since the read, which outranks it. */
	const changed = shallowRef<ReadonlyMap<string, boolean>>(new Map());
	/** The read under way: one that a newer read has overtaken (signing in or out meanwhile) is dropped. */
	const latest: { reading?: Promise<Known> } = {};
	const readNow = async (): Promise<Known> => {
		await session.ready;
		return session.signedIn.value ? readOrFail(calls) : { channelIds: new Set<string>(), complete: true };
	};
	const read = async (): Promise<void> => {
		known.value = undefined;
		changed.value = new Map();
		const reading = readNow();
		latest.reading = reading;
		const channels = await reading;
		if (reading === latest.reading) {
			known.value = channels;
		}
	};
	// The store outlives any one component: it belongs to the session.
	effectScope(true).run(() => {
		watch(
			session.signedIn,
			() => {
				void read();
			},
			{ immediate: true },
		);
	});
	return {
		subscribedTo: (channelId) => changed.value.get(channelId) ?? lookUp(known.value, channelId),
		record: (channelId, subscribed) => {
			changed.value = new Map(changed.value).set(channelId, subscribed);
		},
		retryIfFailed: () => {
			if (known.value === 'failed') {
				void read();
			}
		},
	};
};

/**
 * The viewer's subscriptions, read once for the session and shared by every subscribe button, so a page of bylines
 * makes one read rather than one each. A read that failed is tried again when the next page asks.
 */
export const useSubscriptions = (): Subscriptions => {
	const session = useSession();
	const existing = stores.get(session);
	if (existing !== undefined) {
		existing.retryIfFailed();
		return existing;
	}
	const store = createStore(session, useApi().engagement);
	stores.set(session, store);
	return store;
};

const ALL_SUBSCRIBED: InjectionKey<boolean> = Symbol('every channel shown is subscribed to');

/** For a page that lists only channels the viewer subscribes to: its subscribe buttons know so, and read nothing. */
export const provideAllSubscribed = (): void => {
	provide(ALL_SUBSCRIBED, true);
};

/** Whether the page says every channel on it is subscribed to. */
export const allSubscribed = (): boolean => inject(ALL_SUBSCRIBED, false);
