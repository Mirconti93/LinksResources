// Build and verify an allowlisted plugin ZIP; never publish or start services.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, relative, basename, isAbsolute } from 'node:path';
import { runtime, containerName } from './runtime.mjs';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const output = resolve(args[args.indexOf('--output') + 1] || '');
assert(args.includes('--output') && output !== root && !output.startsWith(root + '/'), 'Output must be explicitly outside the repository');
const verify = args.includes('--verify');
const groups = args.includes('--groups') ? args[args.indexOf('--groups') + 1] : 'compatibility';
assert(/^(compatibility|render|library-rest|export-on-save)(,(compatibility|render|library-rest|export-on-save))*$/.test(groups));
const work = mkdtempSync(join(tmpdir(), 'links-resources-package-'));
let remote;
function run(cmd, params, cwd = root, env = process.env) {
  const r = spawnSync(cmd, params, { cwd, env, encoding: 'utf8', timeout: 540000, maxBuffer: 20 * 1024 * 1024 });
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
  if (r.error || r.status) throw r.error || new Error(`${cmd} exited ${r.status}`);
  return r.stdout;
}
function files(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? files(join(dir, entry.name), prefix + entry.name + '/') : [prefix + entry.name]);
}
try {
  const buildRoot = join(work, 'compile'); mkdirSync(buildRoot);
  for (const entry of ['src', 'package.json', 'babel.config.js']) cpSync(join(root, entry), join(buildRoot, entry), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(buildRoot, 'node_modules'));
  run(process.execPath, [join(root, 'node_modules/@wordpress/scripts/bin/wp-scripts.js'), 'build', '--webpack-copy-php'], buildRoot);
  const stage = join(work, 'stage'); const plugin = join(stage, 'links-resources'); mkdirSync(plugin, { recursive: true });
  cpSync(join(root, 'links-resources.php'), join(plugin, 'links-resources.php'));
  cpSync(join(root, 'includes'), join(plugin, 'includes'), { recursive: true });
  cpSync(join(buildRoot, 'build'), join(plugin, 'build'), { recursive: true });
  const expected = files(plugin).sort();
  assert(expected.length > 5);
  for (const file of expected) assert(file === 'links-resources.php' || /^includes\/[^/]+\.php$/.test(file) || /^build\/[^/]+\.(js|json|php|css)$/.test(file), `Unexpected distributable file ${file}`);
  const metadata = JSON.parse(readFileSync(join(plugin, 'build/block.json')));
  assert(!metadata.script && !metadata.viewScript && !metadata.viewScriptModule, 'No public JavaScript');
  for (const field of ['editorScript', 'style', 'render']) {
    assert(typeof metadata[field] === 'string' && metadata[field].startsWith('file:./'));
    const target = resolve(plugin, 'build', metadata[field].slice(5));
    const rel = relative(join(plugin, 'build'), target);
    assert(!isAbsolute(rel) && !rel.startsWith('..') && existsSync(target), `Unsafe/missing ${field}`);
  }
  assert(!readFileSync(join(plugin, 'build/index.asset.php'), 'utf8').includes('react-jsx-runtime'));
  mkdirSync(output, { recursive: true });
  const zip = join(output, 'links-resources.zip'); rmSync(zip, { force: true });
  run('zip', ['-X', '-q', '-r', zip, 'links-resources'], stage);
  const entries = run('unzip', ['-Z1', zip]).trim().split('\n');
  assert.deepEqual(entries.filter((name) => !name.endsWith('/')).sort(), expected.map((file) => 'links-resources/' + file));
  run('unzip', ['-t', zip]);
  if (verify) {
    assert.equal(process.env.LINKS_RESOURCES_TEST_ENV, '1', 'A disposable environment is required for install verification');
    assert.equal(process.env.LINKS_RESOURCES_TEST_DB, 'tests_links_resources');
    const extracted = join(work, 'installed'); mkdirSync(extracted);
    run('unzip', ['-q', zip, '-d', extracted]);
    remote = '/tmp/' + basename(work);
    const container = containerName();
    runtime(['cp', extracted, `${container}:${remote}`]);
    for (const file of expected.filter((name) => name.endsWith('.php'))) process.stdout.write(runtime(['exec', container, 'php', '-l', remote + '/links-resources/' + file]));
    const binary = process.env.LINKS_RESOURCES_PHP_BINARY || 'php';
    const report = run(binary, ['vendor/bin/phpunit', '-c', 'tests/php/phpunit.xml', '--group', groups, '--log-junit', 'php://stdout'], root, { ...process.env, LINKS_RESOURCES_TEST_PLUGIN: remote + '/links-resources/links-resources.php' });
    assert(/<testsuite\b[^>]*tests="[1-9][0-9]*"/.test(report) && !/<(?:skipped|failure|error)\b/.test(report), 'No empty, skipped or failed package tests');
  }
  console.log(`ZIP CREATED: ${zip}`);
} finally {
  if (remote) runtime(['exec', containerName(), 'rm', '-rf', remote]);
  rmSync(work, { recursive: true, force: true });
}
