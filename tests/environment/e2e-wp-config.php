<?php
/** Dedicated browser-test site, separate from the PHPUnit schema. */
define( 'DB_NAME', 'tests_links_resources_e2e' );
define( 'DB_USER', 'root' );
define( 'DB_PASSWORD', 'disposable-test-only' );
define( 'DB_HOST', 'links-resources-test-db:3306' );
define( 'DB_CHARSET', 'utf8mb4' );
define( 'DB_COLLATE', '' );
$table_prefix = 'e2e_';
define( 'WP_HOME', 'http://localhost:8889' );
define( 'WP_SITEURL', 'http://localhost:8889' );
define( 'WP_ENVIRONMENT_TYPE', 'local' );
define( 'WP_DEBUG', true );
define( 'WP_DEBUG_DISPLAY', false );
define( 'WP_DEBUG_LOG', '/tmp/links-resources-wp-debug.log' );
define( 'DISABLE_WP_CRON', true );
define( 'WP_AUTO_UPDATE_CORE', false );
define( 'AUTOMATIC_UPDATER_DISABLED', true );
define( 'AUTOSAVE_INTERVAL', 86400 );
define( 'AUTH_KEY', 'links-resources-disposable-e2e-only-auth' );
define( 'SECURE_AUTH_KEY', 'links-resources-disposable-e2e-only-secure' );
define( 'LOGGED_IN_KEY', 'links-resources-disposable-e2e-only-login' );
define( 'NONCE_KEY', 'links-resources-disposable-e2e-only-nonce' );
if ( ! defined( 'ABSPATH' ) ) { define( 'ABSPATH', __DIR__ . '/' ); }
require_once ABSPATH . 'wp-settings.php';
