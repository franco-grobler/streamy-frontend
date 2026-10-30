import type { GetTrendingFeedResponse } from '@/api/generated';

/** One video in a feed: what a card shows. Every feed (home, subscriptions, trending, related) returns this shape. */
export type FeedItem = GetTrendingFeedResponse['items'][number];
