/*
 * The empty export makes this file a module, so the block below extends vue-router's RouteMeta instead of replacing
 * the whole 'vue-router' module declaration.
 */
export {};

declare module 'vue-router' {
	interface RouteMeta {
		/** Shown in the document title, before the app's name. */
		title?: string;
		/** Only for someone signed in: anyone else is sent to sign in first, and brought back after. */
		requiresSignIn?: boolean;
		/** Only for someone signed out (signing in, making an account): anyone signed in is sent on to `next`, or home. */
		signedOutOnly?: boolean;
	}
}
