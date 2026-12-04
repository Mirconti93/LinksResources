import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

for (const args of [['unknown'], ['php', 'render'], ['e2e', 'links-resources']]) {
  test(`proof runner fails closed for ${args.join(' ')}`, () => {
    const result = spawnSync(process.execPath, ['scripts/verify.mjs', ...args], {
      encoding: 'utf8',
      env: { ...process.env, LINKS_RESOURCES_TEST_ENV: '', LINKS_RESOURCES_TEST_URL: '', LINKS_RESOURCES_TEST_DB: '' },
    });
    assert.equal(result.status, 1);
    assert(!result.stdout.includes('VERIFIED'));
    assert.match(result.stderr, /Usage:|explicitly disposable environment/);
  });
}

test('unit runner rejects a selection that executes no tests', () => {
  const result = spawnSync(process.execPath, ['scripts/unit.mjs', '--runInBand', '--runTestsByPath', 'tests/unit/does-not-exist.test.js'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Jest failed/);
});
