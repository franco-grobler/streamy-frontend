import { computed, inject, type InjectionKey, provide, type Ref, shallowRef } from 'vue';

import { useOwnChannel } from '@/composables/use-own-channel';

/** The channel the viewer comments from: none while it is asked for, when they have none, or when it can't be known. */
type CommentingChannel = Readonly<Ref<string | undefined>>;

const OWN_COMMENTS: InjectionKey<CommentingChannel> = Symbol('OwnComments');

/**
 * Tells the comments below this component which are the viewer's: those their channel wrote, which they may edit or
 * delete rather than report. Until the API has said which channel is theirs, or when it could not, none is.
 */
export const provideOwnComments = (): void => {
	const { state } = useOwnChannel();
	provide(
		OWN_COMMENTS,
		computed(() => (state.value.status === 'ready' ? state.value.data?.id : undefined)),
	);
};

/** The channel whose comments are the viewer's, as said above this component; none outside a comments section. */
export const useOwnComments = (): CommentingChannel => inject(OWN_COMMENTS, () => shallowRef<string>(), true);
