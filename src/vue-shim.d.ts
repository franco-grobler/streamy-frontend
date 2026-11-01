/*
 * The oxlint type-aware rules run tsgolint, which cannot read .vue files. This
 * gives it a component type to check imports of them against; vue-tsc ignores
 * it and checks every .vue file against its real props and emits.
 */
declare module '*.vue' {
	import type { DefineComponent } from 'vue';

	const component: DefineComponent;
	export default component;
}
