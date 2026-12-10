// Explicit provisioning/build, never invoked by verification commands.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const work = mkdtempSync(join(tmpdir(), 'links-resources-browser-'));
const podman = ['--connection', 'links-resources-tests'];
function run(cmd, args, cwd = root) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (r.error || r.status) throw r.error || new Error(`${cmd} exited ${r.status}`);
}
function container(args) { run('podman', [...podman, ...args]); }
try {
  for (const entry of ['src', 'includes', 'links-resources.php', 'package.json', 'package-lock.json', 'babel.config.js']) cpSync(join(root, entry), join(work, entry), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(work, 'node_modules'));
  run(process.execPath, [join(root, 'node_modules/@wordpress/scripts/bin/wp-scripts.js'), 'build', '--webpack-copy-php'], work);
  rmSync(join(work, 'node_modules'));
  container(['exec', 'links-resources-test-db', 'mariadb', '-uroot', '-pdisposable-test-only', '-e', 'CREATE DATABASE IF NOT EXISTS tests_links_resources_e2e CHARACTER SET utf8mb4;']);
  const exists = spawnSync('podman', [...podman, 'container', 'exists', 'links-resources-test-web']).status === 0;
  if (!exists) container(['run', '-d', '--name', 'links-resources-test-web', '--network', 'links-resources-test', '-p', '127.0.0.1:8889:8889', '-v', `${root}/tests/environment/e2e-wp-config.php:/wordpress/wp-config.php:ro`, '-v', `${root}/tests/environment/router.php:/wordpress/router.php:ro`, 'links-resources-php-test', 'php', '-S', '0.0.0.0:8889', '-t', '/wordpress', '/wordpress/router.php']);
  container(['exec', 'links-resources-test-web', 'mkdir', '-p', '/wordpress/wp-content/plugins']);
  container(['exec', 'links-resources-test-web', 'rm', '-rf', '/wordpress/wp-content/plugins/links-resources']);
  container(['cp', work, 'links-resources-test-web:/wordpress/wp-content/plugins/links-resources']);
  const cli = join(work, 'wp-cli.phar');
  run('curl', ['-fsSL', 'https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar', '-o', cli]);
  container(['cp', cli, 'links-resources-test-web:/tools/wp-cli.phar']);
  const wp = ['exec', 'links-resources-test-web', 'php', '/tools/wp-cli.phar', '--allow-root', '--path=/wordpress'];
  const installed = spawnSync('podman', [...podman, ...wp, 'core', 'is-installed']).status === 0;
  if (!installed) container([...wp, 'core', 'install', '--url=http://localhost:8889', '--title=Links Resources E2E', '--admin_user=lr-test-admin', '--admin_password=disposable-browser-only', '--admin_email=test@example.org', '--skip-email']);
  container([...wp, 'plugin', 'activate', 'links-resources']);
  console.log('Browser site ready at http://localhost:8889 (dedicated test database).');
} finally { rmSync(work, { recursive: true, force: true }); }
