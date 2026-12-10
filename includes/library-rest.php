<?php
/** Authenticated, read-only library API. @package LinksResources */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function links_resources_library_permission() {
	if ( ! is_user_logged_in() || ! current_user_can( 'edit_posts' ) ) {
		return new WP_Error( 'library_forbidden', __( 'Non puoi accedere alla libreria link.', 'links-resources' ), array( 'status' => rest_authorization_required_code() ) );
	}
	return true;
}

function links_resources_library_get( $request ) {
	$repository = new Links_Resources_Library();
	$result = $repository->search( $request->get_param( 'search' ), $request->get_param( 'page' ) );
	if ( is_wp_error( $result ) ) {
		return new WP_Error( 'library_unavailable', __( 'Libreria link non disponibile. Riprova.', 'links-resources' ), array( 'status' => 503 ) );
	}
	return rest_ensure_response( $result );
}

function links_resources_register_library_routes() {
	register_rest_route( 'links-resources/v1', '/links', array(
		'methods' => WP_REST_Server::READABLE,
		'callback' => 'links_resources_library_get',
		'permission_callback' => 'links_resources_library_permission',
		'args' => array(
			'search' => array( 'type' => 'string', 'default' => '' ),
			'page' => array( 'type' => 'integer', 'default' => 1, 'minimum' => 1, 'maximum' => intdiv( PHP_INT_MAX, 20 ) ),
		),
	) );
}
add_action( 'rest_api_init', 'links_resources_register_library_routes' );
