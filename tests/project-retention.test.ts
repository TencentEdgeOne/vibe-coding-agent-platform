import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveMakersProjectName } from '../agents/_lib/makers/project.ts';
import { isConversationProjectGone } from '../agents/_lib/makers/project-gone.ts';
import { VIBE_PROJECT_NAME_PATTERN } from '../shared/project-retention.ts';

const state = { created: false, sessionDir: 'projects/c1', appDir: 'projects/c1/app' };
const previewed = { ...state, created: true, previewPublished: true };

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

function lookup(found: boolean | Error) {
  const calls: string[] = [];
  return {
    calls,
    client: {
      projects: {
        async list({ name }: { name: string }) {
          calls.push(name);
          if (found instanceof Error) throw found;
          return { items: found ? [{ name }] : [] };
        },
      },
    },
  };
}

const context = { env: { API_TOKEN: 'master' } };

test('a previewed conversation whose project is missing is gone', async () => {
  const { client, calls } = lookup(false);
  assert.equal(await isConversationProjectGone(context, previewed, client), true);
  assert.deepEqual(calls, [resolveMakersProjectName(context, previewed)]);
});

test('a project that still exists is not gone', async () => {
  const { client } = lookup(true);
  assert.equal(await isConversationProjectGone(context, previewed, client), false);
});

test('a conversation that never previewed has no project to lose', async () => {
  const { client, calls } = lookup(false);
  assert.equal(await isConversationProjectGone(context, { ...state, created: true }, client), false);
  assert.deepEqual(calls, []);
});

test('a failed lookup is not proof the project is gone', async () => {
  const { client } = lookup(new Error('network'));
  assert.equal(await isConversationProjectGone(context, previewed, client), false);
});

test('a deployed conversation counts as having had a project', async () => {
  const { client } = lookup(false);
  const deployed = { ...state, deployment: { status: 'success' as const, startedAt: 1 } };
  assert.equal(await isConversationProjectGone(context, deployed, client), true);
});
