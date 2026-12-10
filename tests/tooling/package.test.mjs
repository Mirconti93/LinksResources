import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

for (const args of [[], ['--output', process.cwd()], ['--output', process.cwd() + '/build']]) {
  test(`packaging refuses missing or repository-local output: ${args.join(' ')}`, () => {
    const result = spawnSync(process.execPath, ['scripts/package.mjs', ...args], { encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Output must be explicitly outside the repository/);
    assert(!result.stdout.includes('ZIP CREATED'));
  });
}
test('compatibility versions fix both complete native pairs', () => {
  const pairs = JSON.parse(readFileSync('tests/environment/versions.json'));
  assert.deepEqual(Object.keys(pairs).sort(), ['current', 'legacy']);
  for (const pair of Object.values(pairs)) {
    assert.match(pair.php, /^\d+\.\d+\.\d+$/);
    assert(pair.phpImage.includes(':' + pair.php + '-cli-'));
    assert.equal(pair.testTag, pair.wordpress.split('.').length === 2 ? pair.wordpress + '.0' : pair.wordpress);
  }
});
