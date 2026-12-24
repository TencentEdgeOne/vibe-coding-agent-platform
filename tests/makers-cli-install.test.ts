import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { activateSandbox } from '../agents/_lib/lazy/sandbox.ts';
import {
  buildMakersCliInstallCommand,
  DEFAULT_MAKERS_CLI_PACKAGE,
  MAKERS_CLI_PROBE_COMMAND,
  resolveMakersCliPackage,
} from '../agents/_lib/makers/cli-install.ts';
import { createMemoryBlobStore } from '../agents/_lib/session/store.ts';
import type { AgentContext } from '../agents/_lib/runtime/context.ts';

type Options = {
  present?: boolean;
  installExit?: number;
  env?: Record<string, string>;
};

function fakeContext(options: Options = {}) {
  const commands: string[] = [];
  let present = options.present ?? false;
  const context = {
    env: options.env || {},
    blobStore: createMemoryBlobStore(),
    sandbox: {
      extendTimeout: async () => {},
      files: {
        exists: async () => false,
        makeDir: async () => {},
      },
      commands: {
        run: async (command: string) => {
          commands.push(command);
          if (command === MAKERS_CLI_PROBE_COMMAND) {
            return { exitCode: 0, stdout: `EXIT:${present ? 0 : 1}\n`, stderr: '' };
          }
          if (command.includes('npm install -g')) {
            const exit = options.installExit ?? 0;
            if (exit === 0) present = true;
            return { exitCode: 0, stdout: `EXIT:${exit}\n`, stderr: '' };
          }
          return { exitCode: 0, stdout: '', stderr: '' };
        },
      },
    },
  } as unknown as AgentContext;
  return { context, commands };
}

function installCommands(commands: string[]) {
  return commands.filter((command) => command.includes('npm install -g'));
}

test('activation probes the sandbox CLI and installs it when it is missing', async () => {
  const { context, commands } = fakeContext();

  const handle = await activateSandbox(context, 'cid-cli-missing');

  assert.equal(handle.hasFiles, false);
  assert.equal(commands[0], MAKERS_CLI_PROBE_COMMAND);
  assert.deepEqual(installCommands(commands), [
    `${buildMakersCliInstallCommand(DEFAULT_MAKERS_CLI_PACKAGE)}; echo EXIT:$?`,
  ]);
  // The install is verified with the same probe, before the coding agent starts.
  assert.equal(commands.at(-1), MAKERS_CLI_PROBE_COMMAND);
});

test('a sandbox that already has the CLI is not reinstalled', async () => {
  const { context, commands } = fakeContext({ present: true });

  await activateSandbox(context, 'cid-cli-present');

  assert.deepEqual(commands, [MAKERS_CLI_PROBE_COMMAND]);
});

test('the package spec is configurable so a test build can replace the pinned one', async () => {
  const { context, commands } = fakeContext({
    env: { MAKERS_CLI_PACKAGE: '@edgeone/makers@0.0.0-stage' },
  });

  assert.equal(resolveMakersCliPackage(context), '@edgeone/makers@0.0.0-stage');
  await activateSandbox(context, 'cid-cli-custom');

  assert.deepEqual(installCommands(commands), [
    `${buildMakersCliInstallCommand('@edgeone/makers@0.0.0-stage')}; echo EXIT:$?`,
  ]);
});

test('a failed install does not fail activation', async () => {
  const { context, commands } = fakeContext({ installExit: 1 });

  const handle = await activateSandbox(context, 'cid-cli-failed');

  assert.equal(handle.hasFiles, false);
  assert.equal(installCommands(commands).length, 1);
  // No verification probe: the install already reported its own failure.
  assert.equal(commands.filter((command) => command === MAKERS_CLI_PROBE_COMMAND).length, 1);
});

test('the install spec is shell-quoted and activation owns the step', async () => {
  assert.equal(
    buildMakersCliInstallCommand('@edgeone/makers@1.0.3'),
    "npm install -g '@edgeone/makers@1.0.3' --no-audit --no-fund",
  );
  const source = await readFile('agents/_lib/lazy/sandbox.ts', 'utf8');
  assert.match(source, /await ensureMakersCli\(context, vm\)/);
});
