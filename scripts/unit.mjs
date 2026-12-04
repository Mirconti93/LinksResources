import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const work = mkdtempSync(join(tmpdir(), 'links-resources-jest-'));
try {
  const result = spawnSync(process.execPath, [
    'node_modules/@wordpress/scripts/bin/wp-scripts.js', 'test-unit-js', '--config', 'jest.config.cjs',
    ...process.argv.slice(2), '--no-cache', '--json', `--outputFile=${join(work, 'results.json')}`,
  ], { stdio: 'inherit', env: { ...process.env, CI: 'true' } });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Jest failed (${result.status}).`);
  const report = JSON.parse(readFileSync(join(work, 'results.json'), 'utf8'));
  if (!report.success || report.numPassedTests < 1 || report.numFailedTests ||
      report.numPendingTests || report.numTodoTests || report.numPendingTestSuites) {
    throw new Error('Tests must exist, pass and not be skipped/todo.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
