import { inject, type InjectionKey, type Plugin } from 'vue';

/** A value the app provides to every component: the plugin that provides it, and how a component reads it. */
export interface Provided<TValue> {
	/** The plugin that provides `value` to the app it is installed in. */
	readonly plugin: (value: TValue) => Plugin;
	/** The value, from a component's setup; throws, naming what is missing, when the plugin is not installed. */
	readonly use: () => TValue;
}

/** A `name`d value the app provides to every component, such as the API (`Api`) or the session (`Session`). */
export const provided = <TValue>(name: string): Provided<TValue> => {
	const key: InjectionKey<TValue> = Symbol(name);
	return {
		plugin: (value) => ({
			install: (app) => {
				app.provide(key, value);
			},
		}),
		use: () => {
			const value = inject(key);
			if (value === undefined) {
				throw new Error(`use${name}() needs the ${name} plugin: install create${name}Plugin() in the app.`);
			}
			return value;
		},
	};
};
