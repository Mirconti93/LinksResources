<?php
/** Integration tests require the isolated WordPress test library. */
if ( '1' !== getenv( 'LINKS_RESOURCES_TEST_ENV' ) ) {
	throw new RuntimeException( 'Refusing a non-test environment.' );
}
$tests_dir = getenv( 'WP_TESTS_DIR' );
if ( ! $tests_dir || ! is_file( $tests_dir . '/includes/functions.php' ) ) {
	throw new RuntimeException( 'WP_TESTS_DIR must point to an installed WordPress test library.' );
}
$config = $tests_dir . '/wp-tests-config.php';
if ( ! is_file( $config ) ) {
	throw new RuntimeException( 'A dedicated wp-tests-config.php is required.' );
}
require_once $config;
if ( ! defined( 'DB_NAME' ) || ! preg_match( '/^(tests?|wordpress_test)(_|$)/', DB_NAME ) || DB_NAME !== getenv( 'LINKS_RESOURCES_TEST_DB' ) ) {
	throw new RuntimeException( 'Refusing a database without a matching explicit test name.' );
}
require_once $tests_dir . '/includes/functions.php';
tests_add_filter( 'muplugins_loaded', function () {
	$plugin = getenv( 'LINKS_RESOURCES_TEST_PLUGIN' );
	if ( $plugin && ( 0 !== strpos( $plugin, '/tmp/links-resources-package-' ) || false !== strpos( $plugin, '..' ) || ! is_file( $plugin ) ) ) {
		throw new RuntimeException( 'Only a temporary test package may override the plugin.' );
	}
	require $plugin ?: dirname( __DIR__, 2 ) . '/links-resources.php';
} );
require $tests_dir . '/includes/bootstrap.php';
