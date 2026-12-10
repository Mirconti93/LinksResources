import { execFileSync } from 'node:child_process';

export function containerName(profile = process.env.LINKS_RESOURCES_TEST_PROFILE || 'legacy') {
  if (!['legacy', 'current'].includes(profile)) throw new Error('Unknown test profile');
  return profile === 'legacy' ? 'links-resources-test-php' : 'links-resources-test-php-current';
}
export function runtime(args) {
  const engine = process.env.LINKS_RESOURCES_CONTAINER_ENGINE || 'podman';
  if (!['podman', 'docker'].includes(engine)) throw new Error('Unknown container engine');
  const prefix = engine === 'podman' ? ['--connection', 'links-resources-tests'] : [];
  return execFileSync(engine, [...prefix, ...args], { encoding: 'utf8', timeout: 540000, maxBuffer: 20 * 1024 * 1024 });
}
