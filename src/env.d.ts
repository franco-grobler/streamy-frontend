import type { ConfigEnv } from '@/config';

declare global {
	// Vite's own declaration of import.meta.env, extended with the variables this app reads.
	interface ImportMetaEnv extends ConfigEnv {}
}

export {};
