import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach } from 'vitest';

// Every component a test mounts is unmounted after it, so a test attached to the document never leaks into the next.
enableAutoUnmount(afterEach);
