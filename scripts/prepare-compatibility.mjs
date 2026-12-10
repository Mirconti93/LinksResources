// Explicit provisioning only. Verification never invokes this script.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runtime, containerName } from './runtime.mjs';
const root = resolve(import.meta.dirname, '..');
const versions = JSON.parse(readFileSync(resolve(root, 'tests/environment/versions.json')));
const profiles = process.argv.slice(2).length ? process.argv.slice(2) : ['legacy', 'current'];
const engine = process.env.LINKS_RESOURCES_CONTAINER_ENGINE || 'podman';
if (!['podman', 'docker'].includes(engine)) throw new Error('Unknown container engine');
for (const profile of profiles) {
  if (!['legacy', 'current'].includes(profile) || !versions[profile]) throw new Error('Unknown compatibility profile');
  const pair = versions[profile];
  const image = `links-resources-php-test-${profile}`;
  const prefix = engine === 'podman' ? ['--connection', 'links-resources-tests'] : [];
  const build = spawnSync(engine, [...prefix, 'build', '-f', 'tests/environment/Containerfile', '--build-arg', `PHP_IMAGE=${pair.phpImage}`, '--build-arg', `WORDPRESS_VERSION=${pair.wordpress}`, '--build-arg', `WP_TESTS_VERSION=${pair.testTag}`, '-t', image, '.'], { cwd: root, stdio: 'inherit' });
  if (build.error || build.status) throw build.error || new Error('Test image build failed');
  const name = containerName(profile);
  const exists = spawnSync(engine, [...prefix, 'container', 'inspect', name], { stdio: 'ignore' }).status === 0;
  if (!exists) process.stdout.write(runtime(['run', '-d', '--name', name, '--network', 'links-resources-test', '-v', `${root}:/plugin:ro`, '-v', `${root}/tests/environment/wp-tests-config.php:/wp-tests/wp-tests-config.php:ro`, image]));
  // Do not silently replace an older container: exact pair assertions will reject it.
  process.stdout.write(runtime(['exec', name, 'php', '-r', 'echo PHP_VERSION . "\\n"; require "/wordpress/wp-includes/version.php"; echo $wp_version . "\\n";']));
}
