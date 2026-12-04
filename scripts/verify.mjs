import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'links-resources-proof-'));
const [mode, group] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root, encoding: 'utf8', timeout: 540000, maxBuffer: 20 * 1024 * 1024,
    env: { ...process.env, CI: 'true', TMPDIR: work }, ...options,
  });
  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${command} failed (${result.status})`);
  return result.stdout;
}
function bootstrap() {
  run(process.execPath, ['--test', 'tests/tooling/verify.test.mjs']);
  run(process.execPath, ['scripts/unit.mjs', '--runInBand', '--runTestsByPath', 'tests/unit/bootstrap.test.js']);
  run(process.execPath, ['node_modules/@wordpress/scripts/bin/wp-scripts.js', 'lint-js', 'src', 'tests/unit']);
  run(process.execPath, ['node_modules/@wordpress/scripts/bin/wp-scripts.js', 'lint-style', 'src/**/*.scss']);
  const buildRoot = join(work, 'plugin');
  cpSync(join(root, 'src'), join(buildRoot, 'src'), { recursive: true });
  for (const file of ['package.json', 'babel.config.cjs', 'links-resources.php']) {
    cpSync(join(root, file), join(buildRoot, file));
  }
  symlinkSync(join(root, 'node_modules'), join(buildRoot, 'node_modules'), 'dir');
  run(process.execPath, [join(root, 'node_modules/@wordpress/scripts/bin/wp-scripts.js'), 'build', '--webpack-copy-php'], { cwd: buildRoot });
  const build = join(buildRoot, 'build');
  const metadata = json(join(build, 'block.json'));
  assert.deepEqual(metadata, json(join(root, 'src/block.json')));
  for (const file of ['index.js', 'index.asset.php', 'style-index.css', 'render.php']) {
    assert(existsSync(join(build, file)), `Missing built artifact ${file}`);
  }
  const asset = readFileSync(join(build, 'index.asset.php'), 'utf8');
  for (const dependency of ['wp-blocks', 'wp-block-editor', 'wp-i18n']) assert(asset.includes(dependency));
  assert(!metadata.viewScript && !metadata.script, 'No frontend JavaScript');
  const php = readFileSync(join(root, 'links-resources.php'), 'utf8');
  assert(php.includes("defined( 'ABSPATH' )"));
  assert(php.includes("register_block_type( __DIR__ . '/build' )"));
  assert(php.includes('Requires at least: 6.3') && php.includes('Requires PHP: 7.4'));
  console.log('BOOTSTRAP VERIFIED');
}
function testEnvironment() {
  assert.equal(process.env.LINKS_RESOURCES_TEST_ENV, '1', 'Set LINKS_RESOURCES_TEST_ENV=1 for an explicitly disposable environment');
  const url = new URL(process.env.LINKS_RESOURCES_TEST_URL || '');
  assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Only loopback WordPress test URLs are allowed');
  assert(url.port && !['80', '443'].includes(url.port), 'Use a dedicated nonstandard test port');
  assert(/^(?:tests?|wordpress_test)(?:_|$)/.test(process.env.LINKS_RESOURCES_TEST_DB || ''), 'Database must have an explicit test prefix');
}
function php() {
  testEnvironment();
  assert(/^[a-z][a-z-]*$/.test(group || ''), 'A test group is required');
  const binary = process.env.LINKS_RESOURCES_PHP_BINARY || 'php';
  const report = run(binary, ['vendor/bin/phpunit', '-c', 'tests/php/phpunit.xml', '--group', group, '--log-junit', 'php://stdout']);
  // PHPUnit exits nonzero for failures; additionally require executed tests and no skipped/incomplete tests.
  const suites = [...report.matchAll(/<testsuite\b[^>]*\btests="(\d+)"[^>]*>/g)];
  assert(suites.length && suites.some((suite) => Number(suite[1]) > 0), 'No executed PHPUnit tests');
  assert(!/<(?:skipped|failure|error)\b/.test(report), 'PHP tests were skipped or failed');
  console.log(`PHP ${group} VERIFIED`);
}
function e2e() {
  testEnvironment();
  assert(/^[a-z][a-z-]*$/.test(group || ''), 'An E2E suite is required');
  const reportPath = join(work, 'playwright.json');
  run(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', `${group}.spec.js`, '--config=playwright.config.cjs', '--reporter=json', `--output=${join(work, 'artifacts')}`], {
    env: { ...process.env, CI: 'true', PLAYWRIGHT_JSON_OUTPUT_NAME: reportPath },
  });
  const report = json(reportPath);
  assert(report.stats.expected > 0 && !report.stats.unexpected && !report.stats.skipped && !report.stats.flaky, 'No empty, skipped or flaky E2E suites');
  console.log(`E2E ${group} VERIFIED`);
}
try {
  if (mode === 'bootstrap') bootstrap();
  else if (mode === 'php') php();
  else if (mode === 'e2e') e2e();
  else if (mode === 'package') {
    // Implemented by task 9; absence is a hard failure, never a placeholder success.
    run(process.execPath, ['scripts/package.mjs', '--verify', '--output', work]);
    assert(existsSync(join(work, 'links-resources.zip')), 'No plugin ZIP generated');
    console.log('PACKAGE VERIFIED');
  } else throw new Error('Usage: node scripts/verify.mjs bootstrap|php <group>|e2e <suite>|package');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
