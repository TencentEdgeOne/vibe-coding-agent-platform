/**
 * The Makers CLI the template runs (`makers dev`, `makers deploy`) is not part
 * of every sandbox image. Activation owns that gap: before the coding agent
 * starts, probe the VM once and install the pinned CLI when it is missing.
 *
 * This runs through `context.sandbox.commands` from the Agent Runtime, not the
 * coding agent's `commands` MCP tool, so the prompt's "never install or upgrade
 * the CLI" rule and the command wrapper's allowlist stay intact.
 */
import type { AgentContext } from '../runtime/context.ts';
import { runCommandCapturingExit } from '../project/commands.ts';
import { shellQuote } from '../utils/shell.ts';
import { once } from '../lazy/inflight.ts';

/** Full package spec, so a test build or a tarball can replace the pinned one. */
export const MAKERS_CLI_PACKAGE_ENV = 'MAKERS_CLI_PACKAGE';
export const DEFAULT_MAKERS_CLI_PACKAGE = '@edgeone/makers@1.0.3';

const PROBE_TIMEOUT_SECONDS = 15;
const INSTALL_TIMEOUT_SECONDS = 180;

/**
 * `command -v` is the check, and the echoed status keeps the sandbox from
 * reporting a plain missing command as SANDBOX_UNKNOWN_ERROR with no output.
 */
export const MAKERS_CLI_PROBE_COMMAND = 'command -v makers >/dev/null 2>&1; echo EXIT:$?';

export function resolveMakersCliPackage(context: AgentContext) {
  const configured = context?.env?.[MAKERS_CLI_PACKAGE_ENV]?.trim();
  return configured || DEFAULT_MAKERS_CLI_PACKAGE;
}

export function buildMakersCliInstallCommand(packageSpec: string) {
  return `npm install -g ${shellQuote(packageSpec)} --no-audit --no-fund`;
}

/**
 * Concurrent activations on the same VM share one install. The entry is dropped
 * when it settles: a later activation probes again, so a replaced VM (or a
 * failed install) is never hidden by a memo that outlives the VM.
 */
const installing = new Map<unknown, Promise<boolean>>();

export function ensureMakersCli(context: AgentContext, vm?: unknown): Promise<boolean> {
  if (vm && installing.has(vm)) return installing.get(vm) as Promise<boolean>;
  const job = once(context, 'makers-cli:ensure', () => installIfMissing(context));
  if (!vm) return job;
  installing.set(vm, job);
  void job.finally(() => {
    if (installing.get(vm) === job) installing.delete(vm);
  });
  return job;
}

async function installIfMissing(context: AgentContext): Promise<boolean> {
  try {
    const probe = await runCommandCapturingExit(context, MAKERS_CLI_PROBE_COMMAND, {
      timeout: PROBE_TIMEOUT_SECONDS,
    });
    if (probe.exitCode === 0) return true;

    const packageSpec = resolveMakersCliPackage(context);
    const installed = await runCommandCapturingExit(
      context,
      buildMakersCliInstallCommand(packageSpec),
      { timeout: INSTALL_TIMEOUT_SECONDS },
    );
    if (installed.exitCode !== 0) {
      console.warn('[sandbox]', {
        stage: 'makers-cli-install-failed',
        package: packageSpec,
        error: [installed.stderr, installed.stdout].map((part) => part.trim()).filter(Boolean).join('\n')
          || `npm exited ${installed.exitCode}`,
      });
      return false;
    }

    const verified = await runCommandCapturingExit(context, MAKERS_CLI_PROBE_COMMAND, {
      timeout: PROBE_TIMEOUT_SECONDS,
    });
    if (verified.exitCode !== 0) {
      console.warn('[sandbox]', {
        stage: 'makers-cli-install-failed',
        package: packageSpec,
        error: 'the CLI is still not on PATH after npm reported success',
      });
      return false;
    }
    return true;
  } catch (error) {
    console.warn('[sandbox]', {
      stage: 'makers-cli-install-failed',
      error: error instanceof Error ? error.message : String(error || ''),
    });
    return false;
  }
}
