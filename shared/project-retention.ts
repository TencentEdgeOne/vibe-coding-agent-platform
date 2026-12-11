/**
 * The contract between this template and the workspace's cleanup job
 * (`vibe-cleaner`). Both templates ship this file unchanged; the cleaner keeps
 * its own copy of the same constants. Change one, change all three.
 *
 * Every conversation gets its own Makers project the first time it previews,
 * not the first time it deploys, so a project exists for every conversation
 * that ever reached a preview. Nothing in the template deletes them. The
 * cleaner does, by name and by inactivity:
 *
 *   - name: `vibe-app-<12 hex>` is the only shape it will touch, so an
 *     operator's own projects in the same workspace are never candidates;
 *   - activity: the newest of the project's `modifiedOn` (a deploy bumps it)
 *     and the `VIBE_LAST_ACTIVE_AT` env var the runtime writes on every
 *     preview and deploy (a preview does not bump `modifiedOn`).
 */

/** Prefix of every per-conversation project. Followed by `-` and 12 hex chars. */
export const VIBE_PROJECT_PREFIX = 'vibe-app';

export const VIBE_PROJECT_NAME_PATTERN = /^vibe-app-[0-9a-f]{12}$/;

/** Days without a preview or deploy before the cleaner deletes the project. */
export const PROJECT_RETENTION_DAYS = 1;

/** Project env var holding the last preview/deploy time, as an ISO string. */
export const LAST_ACTIVE_ENV_KEY = 'VIBE_LAST_ACTIVE_AT';
