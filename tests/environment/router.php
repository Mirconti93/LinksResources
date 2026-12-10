<?php
/** Router for the disposable PHP built-in web server. */
$path = parse_url( $_SERVER['REQUEST_URI'], PHP_URL_PATH );
if ( is_string( $path ) && '/' !== $path && is_file( __DIR__ . rawurldecode( $path ) ) ) {
	return false;
}
require __DIR__ . '/index.php';
