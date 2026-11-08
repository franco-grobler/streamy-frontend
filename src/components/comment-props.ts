import type { Comment } from '@/api/types';

/** A comment as a thread shows it, by CommentItem, and by CommentEntry around it. */
export interface CommentProps {
	readonly comment: Comment;
	/** The moment ages are told from, shared by every comment so they agree. */
	readonly now: Date;
	/** For a reply that answers another reply, the handle of the one it answers. */
	readonly replyingTo?: string | undefined;
}
