import {
	computed,
	inject,
	type InjectionKey,
	onMounted,
	onUnmounted,
	provide,
	type Ref,
	shallowRef,
	type WritableComputedRef,
} from 'vue';

/** Which of the header's popups is open, by name; none while they are all closed. */
const OPEN: InjectionKey<Ref<string | undefined>> = Symbol('open header popup');

/** Keeps the popups below to one open at a time: for the component that holds them all. */
export const provideHeaderPopups = (): void => {
	provide(OPEN, shallowRef<string>());
};

/**
 * Whether the header popup `name` is open. Opening it closes any other below the same provideHeaderPopups (on its own,
 * it is alone), so two never overlap in the header's corner; and a click anywhere outside the element `root` gives (the
 * popup's own, from a template ref) closes it.
 */
export const useHeaderPopup = (name: string, root: () => Element | null): WritableComputedRef<boolean> => {
	const shown = inject(OPEN, () => shallowRef<string>(), true);
	const open = computed({
		get: () => shown.value === name,
		set: (value: boolean) => {
			if (value) {
				shown.value = name;
				return;
			}
			// Closing this one leaves another that is open as it was.
			if (shown.value === name) {
				shown.value = undefined;
			}
		},
	});
	const closeOutside = (event: Readonly<Event>): void => {
		const element = root();
		if (open.value && element !== null && !event.composedPath().includes(element)) {
			open.value = false;
		}
	};
	onMounted(() => {
		document.addEventListener('click', closeOutside);
	});
	onUnmounted(() => {
		document.removeEventListener('click', closeOutside);
	});
	return open;
};
