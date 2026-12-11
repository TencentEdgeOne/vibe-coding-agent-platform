'use client';

import { useEffect } from 'react';
import { fetchProjectGone } from '../workspace-api';
import type { WorkspaceStateApi } from './use-workspace-state';

/** How often an open conversation asks whether its project was cleaned up. */
const PROJECT_GONE_POLL_MS = 60_000;

/**
 * The cleanup job deletes a conversation's project one hour after it was
 * created. An open tab learns about it here, so the restart dialog appears
 * without the user having to try something first.
 */
export function useProjectGone(options: {
  conversationId: string | null;
  workspace: WorkspaceStateApi;
}) {
  const { conversationId, workspace } = options;
  const { projectGone, setProjectGone } = workspace;

  useEffect(() => {
    if (!conversationId || projectGone) return;
    const controller = new AbortController();
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      void fetchProjectGone(conversationId, controller.signal).then((gone) => {
        if (gone && !controller.signal.aborted) setProjectGone(true);
      });
    };
    const timer = window.setInterval(check, PROJECT_GONE_POLL_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [conversationId, projectGone, setProjectGone]);
}
