<?php
/** Disposable container only. No connection to a host database. */
define( 'ABSPATH', '/wordpress/' );
define( 'DB_NAME', 'tests_links_resources' );
define( 'DB_USER', 'root' );
define( 'DB_PASSWORD', 'disposable-test-only' );
define( 'DB_HOST', 'links-resources-test-db:3306' );
define( 'DB_CHARSET', 'utf8' );
define( 'DB_COLLATE', '' );
define( 'WP_DEBUG', true );
define( 'WP_TESTS_DOMAIN', 'localhost:8889' );
define( 'WP_TESTS_EMAIL', 'admin@example.org' );
define( 'WP_TESTS_TITLE', 'Links Resources disposable tests' );
define( 'WP_PHP_BINARY', 'php' );
$table_prefix = 'wptests_';
