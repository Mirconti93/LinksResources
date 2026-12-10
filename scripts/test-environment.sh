#!/bin/sh
# Explicit, user-authorized provisioning, separate from read-only proofs.
set -eu
cd "$(dirname "$0")/.."
connection=links-resources-tests
if ! podman machine inspect "$connection" >/dev/null 2>&1; then
  podman machine init --cpus 2 --memory 2048 --disk-size 12 --update-connection=false "$connection"
fi
if ! podman --connection "$connection" info >/dev/null 2>&1; then
  podman machine start --update-connection=false "$connection"
fi
podman --connection "$connection" network exists links-resources-test || podman --connection "$connection" network create links-resources-test
podman --connection "$connection" build -f tests/environment/Containerfile -t links-resources-php-test .
if ! podman --connection "$connection" container exists links-resources-test-db; then
  podman --connection "$connection" run -d --name links-resources-test-db --network links-resources-test -e MARIADB_ROOT_PASSWORD=disposable-test-only -e MARIADB_DATABASE=tests_links_resources docker.io/library/mariadb:10.11
else
  podman --connection "$connection" start links-resources-test-db
fi
if ! podman --connection "$connection" container exists links-resources-test-php; then
  podman --connection "$connection" run -d --name links-resources-test-php --network links-resources-test \
    -v "$PWD:/plugin:ro" \
    -v "$PWD/tests/environment/wp-tests-config.php:/wp-tests/wp-tests-config.php:ro" \
    links-resources-php-test
else
  podman --connection "$connection" start links-resources-test-php
fi
# Only a disposable database is touched; no host ports or database volumes.
attempt=0
until podman --connection "$connection" exec links-resources-test-db mariadb-admin ping -pdisposable-test-only --silent >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  [ "$attempt" -lt 60 ] || { echo 'Test database did not become ready' >&2; exit 1; }
  sleep 1
done
printf '%s\n' 'Disposable PHP/WordPress test environment ready (no HTTP server).'
