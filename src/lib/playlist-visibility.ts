import type { Playlist } from '@/api/types';

export type PlaylistVisibility = Playlist['visibility'];

/** Who can see a playlist, in the viewer's words, as a choice is offered: the most private first. */
export const VISIBILITY_CHOICES: readonly { readonly value: PlaylistVisibility; readonly label: string }[] = [
	{ value: 'private', label: 'Only you' },
	{ value: 'unlisted', label: 'Anyone with the link' },
	{ value: 'public', label: 'Everyone' },
];

/** Who can see a playlist, as a list says it beside its title. */
export const VISIBILITY_LABELS: Readonly<Record<PlaylistVisibility, string>> = {
	private: 'Private',
	unlisted: 'Unlisted',
	public: 'Public',
};
