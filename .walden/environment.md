# Environment Probes

- node: ["node", "--version"]
- npm: ["npm", "--version"]
- playwright: ["node", "-p", "require('@playwright/test/package.json').version"]
- wp-env: ["node", "-p", "require('./node_modules/@wordpress/env/package.json').version"]
- php: ["podman", "--connection", "links-resources-tests", "exec", "links-resources-test-php", "php", "-r", "echo PHP_VERSION;"]
- php-current: ["podman", "--connection", "links-resources-tests", "exec", "links-resources-test-php-current", "php", "-r", "echo PHP_VERSION;"]
- phpunit: ["podman", "--connection", "links-resources-tests", "exec", "links-resources-test-php", "php", "/tools/vendor/bin/phpunit", "--version"]
- phpunit-current: ["podman", "--connection", "links-resources-tests", "exec", "links-resources-test-php-current", "php", "/tools/vendor/bin/phpunit", "--version"]
- wordpress-current: ["podman", "--connection", "links-resources-tests", "exec", "links-resources-test-php-current", "php", "-r", "require '/wordpress/wp-includes/version.php'; echo $wp_version;"]
- wordpress: ["podman", "--connection", "links-resources-tests", "exec", "links-resources-test-php", "php", "-r", "require '/wordpress/wp-includes/version.php'; echo $wp_version;"]
