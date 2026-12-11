import { Makers } from '@edgeone/makers-sdk';
import type { AgentContext } from '../runtime/context.ts';
import type { ProjectState } from '../types.ts';
import { resolveMakersProjectName } from './project.ts';
import { resolveMakersMasterToken } from './token.ts';

/**
 * Whether this conversation's Makers project has been deleted by the
 * workspace cleanup job (which removes every conversation project one hour
 * after it was created).
 *
 * The project is created on the first preview, so a conversation that never
 * previewed has nothing to lose: `previewPublished` / `deployment` are the
 * proof one existed. Only a lookup that succeeds and finds no project counts
 * as gone — a failed lookup is not evidence, and a false alarm would throw the
 * user out of a working conversation.
 */
export type ProjectLookupClient = {
  projects: {
    list(options: { name: string; pageSize?: number }): Promise<{ items: Array<{ name: string }> }>;
  };
};

export function projectWasCreated(state: ProjectState) {
  return Boolean(state.previewPublished || state.previewUrl || state.deployment);
}

export async function isConversationProjectGone(
  context: AgentContext,
  state: ProjectState,
  client?: ProjectLookupClient,
) {
  if (!projectWasCreated(state)) return false;
  const token = resolveMakersMasterToken(context);
  if (!token && !client) return false;
  const name = resolveMakersProjectName(context, state);
  try {
    const projects = (client ?? new Makers({
      token,
      ...(state.makersApiRegion ? { region: state.makersApiRegion } : {}),
    })).projects;
    const listed = await projects.list({ name, pageSize: 10 });
    return !listed.items.some((project) => project.name === name);
  } catch {
    return false;
  }
}
