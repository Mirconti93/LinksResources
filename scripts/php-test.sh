#!/bin/sh
# Pure execution adapter: never creates, starts or stops services.
set -eu
[ "${LINKS_RESOURCES_TEST_ENV:-}" = 1 ] || { echo 'Disposable test environment required' >&2; exit 1; }
[ "${LINKS_RESOURCES_TEST_DB:-}" = tests_links_resources ] || { echo 'Unexpected database' >&2; exit 1; }
if [ "${1:-}" = vendor/bin/phpunit ]; then
  shift
  set -- /tools/vendor/bin/phpunit "$@"
fi
case "${LINKS_RESOURCES_TEST_PROFILE:-legacy}" in
  legacy) container=links-resources-test-php ;;
  current) container=links-resources-test-php-current ;;
  *) echo 'Unknown test profile' >&2; exit 1 ;;
esac
case "${LINKS_RESOURCES_CONTAINER_ENGINE:-podman}" in
  podman) set -- podman --connection links-resources-tests exec \
    -e LINKS_RESOURCES_TEST_ENV=1 -e LINKS_RESOURCES_TEST_DB=tests_links_resources \
    -e "LINKS_RESOURCES_TEST_PLUGIN=${LINKS_RESOURCES_TEST_PLUGIN:-}" -e "LINKS_RESOURCES_TEST_PROFILE=${LINKS_RESOURCES_TEST_PROFILE:-legacy}" "$container" php "$@" ;;
  docker) set -- docker exec \
    -e LINKS_RESOURCES_TEST_ENV=1 -e LINKS_RESOURCES_TEST_DB=tests_links_resources \
    -e "LINKS_RESOURCES_TEST_PLUGIN=${LINKS_RESOURCES_TEST_PLUGIN:-}" -e "LINKS_RESOURCES_TEST_PROFILE=${LINKS_RESOURCES_TEST_PROFILE:-legacy}" "$container" php "$@" ;;
  *) echo 'Unknown container engine' >&2; exit 1 ;;
esac
exec "$@"
