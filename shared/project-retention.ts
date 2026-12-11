/**
 * The contract between this template and the workspace's cleanup job
 * (`vibe-cleaner`). Both templates ship this file unchanged; the cleaner keeps
 * its own copy of the name pattern. Change one, change all three.
 *
 * Every conversation gets its own Makers project the first time it previews.
 * The cleaner deletes every project whose name has this shape one hour after
 * it was created, whatever happened since. When it does, the conversation
 * ends: the workspace shows a dialog whose only way on is a new conversation
 * (see agents/_lib/makers/project-gone.ts).
 *
 * An operator's own projects in the same workspace never match the pattern, so
 * they are never candidates.
 */

/** Prefix of every per-conversation project. Followed by `-` and 12 hex chars. */
export const VIBE_PROJECT_PREFIX = 'vibe-app';

export const VIBE_PROJECT_NAME_PATTERN = /^vibe-app-[0-9a-f]{12}$/;
