<?php
/** Separate process/connection; never run outside the disposable test DB. */
if ( '1' !== getenv( 'LINKS_RESOURCES_TEST_ENV' ) || 'tests_links_resources' !== getenv( 'LINKS_RESOURCES_TEST_DB' ) || ! preg_match( '/^wptests_lr_[a-f0-9]+_$/', $argv[1] ?? '' ) ) {
	exit( 2 );
}
require '/wp-tests/wp-tests-config.php';
define( 'WP_INSTALLING', true );
require ABSPATH . 'wp-settings.php';
require dirname( __DIR__, 2 ) . '/links-resources.php';
$wpdb->set_prefix( $argv[1] );
$repository = new Links_Resources_Library();
echo 'READY ' . $wpdb->get_var( 'SELECT CONNECTION_ID()' ) . "\n";
flush();
fgets( STDIN );
$hold = 'hold' === $argv[2];
if ( $hold ) {
	$wpdb->query( 'START TRANSACTION' );
}
$result = $repository->insert( array( 'text' => 'Concorrente', 'url' => 'https://example.com/concurrent', 'source' => 'Fonte' ) );
echo wp_json_encode( is_wp_error( $result ) ? array( 'error' => $result->get_error_code() ) : $result ) . "\n";
flush();
if ( $hold ) {
	fgets( STDIN );
	$wpdb->query( 'COMMIT' );
}
