import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveMakersProjectName } from '../agents/_lib/makers/project.ts';
import { resetMakersHeartbeat, touchMakersProject } from '../agents/_lib/makers/heartbeat.ts';
import {
  LAST_ACTIVE_ENV_KEY,
  VIBE_PROJECT_NAME_PATTERN,
} from '../shared/project-retention.ts';

const state = { created: false, sessionDir: 'projects/c1', appDir: 'projects/c1/app' };

// The cleanup job deletes by this pattern, so a name outside it would live
// forever and a name inside it from some other source would be deleted.
test('a conversation project name is the one shape the cleaner matches', () => {
  assert.match(resolveMakersProjectName({ env: {} }, state), VIBE_PROJECT_NAME_PATTERN);
});

test('a pinned project name is outside the cleanup pattern', () => {
  const name = resolveMakersProjectName({ env: { MAKERS_DEPLOY_PROJECT_NAME: 'my-site' } }, state);
  assert.equal(name, 'my-site');
  assert.doesNotMatch(name, VIBE_PROJECT_NAME_PATTERN);
});

function fakeClient(projectId = 'p-1') {
  const writes: Array<{ projectId: string; envVars: ReadonlyArray<{ key: string; value: string }> }> = [];
  return {
    writes,
    client: {
      projects: {
        async list({ name }: { name: string }) {
          return { items: projectId ? [{ name, projectId }] : [] };
        },
        async setEnvs(input: { projectId: string; envVars: ReadonlyArray<{ key: string; value: string }> }) {
          writes.push(input);
        },
      },
    },
  };
}

test('the heartbeat writes the last-active time onto the project', async () => {
  resetMakersHeartbeat();
  const { client, writes } = fakeClient();
  const now = Date.parse('2026-12-11T00:00:00Z');
  assert.equal(await touchMakersProject('master', 'vibe-app-aaaaaaaaaaaa', undefined, { client, now }), true);
  assert.deepEqual(writes, [{
    projectId: 'p-1',
    envVars: [{ key: LAST_ACTIVE_ENV_KEY, value: '2026-12-11T00:00:00.000Z' }],
  }]);
});

test('the heartbeat writes at most once per project per ten minutes', async () => {
  resetMakersHeartbeat();
  const { client, writes } = fakeClient();
  const now = Date.parse('2026-12-11T00:00:00Z');
  await touchMakersProject('master', 'vibe-app-bbbbbbbbbbbb', undefined, { client, now });
  await touchMakersProject('master', 'vibe-app-bbbbbbbbbbbb', undefined, { client, now: now + 60_000 });
  await touchMakersProject('master', 'vibe-app-bbbbbbbbbbbb', undefined, { client, now: now + 11 * 60_000 });
  assert.equal(writes.length, 2);
});

test('a heartbeat failure never reaches the caller', async () => {
  resetMakersHeartbeat();
  const client = {
    projects: {
      async list(): Promise<never> { throw new Error('network'); },
      async setEnvs() {},
    },
  };
  assert.equal(await touchMakersProject('master', 'vibe-app-cccccccccccc', undefined, { client }), false);
  assert.equal(await touchMakersProject('', 'vibe-app-cccccccccccc'), false);
});
