import { Makers } from '@edgeone/makers-sdk';
import type { ProjectState } from '../types.ts';
import { LAST_ACTIVE_ENV_KEY } from '../../../shared/project-retention.ts';

/**
 * Mark the conversation's project as in use, so the workspace cleanup job
 * leaves it alone.
 *
 * Why an env var: `modifiedOn` moves on a deploy but not on a preview, and a
 * no-op `projects.update` does not move it either (measured). Env vars are the
 * one project field the runtime can write cheaply and the cleaner can read.
 *
 * Why the master token: tenant tokens are rejected on the env APIs (error 107,
 * "Action has not found") — the same reason `syncSandboxEnvToMakersProject`
 * uses it.
 *
 * Best effort, always: a failed heartbeat costs at worst an early cleanup of a
 * project the next preview recreates under the same name. It must never fail
 * the preview or deploy it rides on.
 */
export type MakersHeartbeatClient = {
  projects: {
    list(options: { name: string; pageSize?: number }): Promise<{
      items: Array<{ name: string; projectId: string }>;
    }>;
    setEnvs(input: {
      projectId: string;
      envVars: ReadonlyArray<{ key: string; value: string }>;
    }): Promise<void>;
  };
};

/** Every Makers command calls in here; one write per project per window is plenty. */
const HEARTBEAT_INTERVAL_MS = 10 * 60 * 1000;
const lastBeat = new Map<string, number>();

export async function touchMakersProject(
  masterToken: string,
  projectName: string,
  region?: ProjectState['makersApiRegion'],
  options: { client?: MakersHeartbeatClient; now?: number } = {},
) {
  if (!masterToken || !projectName) return false;
  const now = options.now ?? Date.now();
  const previous = lastBeat.get(projectName);
  if (previous !== undefined && now - previous < HEARTBEAT_INTERVAL_MS) return false;

  try {
    const client = options.client ?? new Makers({
      token: masterToken,
      ...(region === 'china' || region === 'global' ? { region } : {}),
    });
    const listed = await client.projects.list({ name: projectName, pageSize: 10 });
    const projectId = listed.items.find((project) => project.name === projectName)?.projectId;
    if (!projectId) return false;
    await client.projects.setEnvs({
      projectId,
      envVars: [{ key: LAST_ACTIVE_ENV_KEY, value: new Date(now).toISOString() }],
    });
    lastBeat.set(projectName, now);
    return true;
  } catch {
    return false;
  }
}

/** Tests only. */
export function resetMakersHeartbeat() {
  lastBeat.clear();
}
