import type { AgentContext } from './_lib/runtime/context.ts';
import { resolveConversationId } from './_lib/runtime/request.ts';
import { getProjectState } from './_lib/session/store.ts';
import { isConversationProjectGone } from './_lib/makers/project-gone.ts';

/** Polled by an open conversation: has the cleanup job deleted its project? */
export async function onRequestGet(context: AgentContext) {
  const { conversationId } = resolveConversationId(context, { allowQuery: true });
  let projectGone = false;
  if (conversationId) {
    try {
      projectGone = await isConversationProjectGone(context, await getProjectState(context, conversationId));
    } catch {
      projectGone = false;
    }
  }
  return new Response(JSON.stringify({ ok: true, projectGone }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
