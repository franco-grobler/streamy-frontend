import { inject, type InjectionKey, onUnmounted, provide, type ShallowRef, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

/** A message for the page the viewer is on, such as what became of what they did on the page before. */
type Notice = ShallowRef<string | undefined>;

const NOTICE: InjectionKey<Notice> = Symbol('Notice');

const none = (): Notice => shallowRef<string>();

/**
 * Starts the notice for the pages below this component, and gives it to show. It is said on the page it is given on,
 * and forgotten as the viewer moves on: give it once the navigation it is for is done.
 */
export const provideNotice = (): Readonly<Notice> => {
	const notice = none();
	const stopForgetting = useRouter().afterEach(() => {
		notice.value = undefined;
	});
	onUnmounted(stopForgetting);
	provide(NOTICE, notice);
	return notice;
};

/** The notice for the page the viewer is on, as started above this component; none outside the app. */
export const useNotice = (): Notice => inject(NOTICE, none, true);
