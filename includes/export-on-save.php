<?php
/** Export only from successful, explicitly marked native REST saves. @package LinksResources */
if ( ! defined( 'ABSPATH' ) ) { exit; }

/** Request identity, not post meta or options, scopes the response report. */
function links_resources_export_reports() {
	static $reports;
	if ( ! $reports ) { $reports = new SplObjectStorage(); }
	return $reports;
}

function links_resources_export_after_insert( $post, $request ) {
	if ( '1' !== $request->get_header( 'X-Links-Resources-Export' ) || ! in_array( $request->get_method(), array( 'POST', 'PUT' ), true ) || ! in_array( $post->post_type, array( 'post', 'page' ), true ) || wp_is_post_revision( $post->ID ) || wp_is_post_autosave( $post->ID ) ) { return; }
	$base = 'post' === $post->post_type ? 'posts' : 'pages';
	if ( ! in_array( $request->get_route(), array( '/wp/v2/' . $base, '/wp/v2/' . $base . '/' . $post->ID ), true ) ) { return; }
	$report = array( 'status' => 'success', 'inserted' => 0, 'reused' => 0, 'skipped' => 0, 'failed' => 0, 'issues' => array() );
	if ( ! is_user_logged_in() || ! current_user_can( 'edit_posts' ) || ! current_user_can( 'edit_post', $post->ID ) || ! wp_verify_nonce( $request->get_header( 'X-WP-Nonce' ), 'wp_rest' ) ) {
		$report['failed'] = 1;
		$report['issues'][] = array( 'code' => 'export_forbidden' );
	} else {
		try {
			// Capture the persisted string once, never mutable editor/request attributes.
			$snapshot = get_post_field( 'post_content', $post->ID, 'raw' );
			$repository = new Links_Resources_Library();
			$visit = static function ( $blocks ) use ( &$visit, &$report, $repository ) {
				foreach ( $blocks as $block ) {
					if ( 'links-resources/list' === $block['blockName'] && isset( $block['attrs']['items'] ) && is_array( $block['attrs']['items'] ) ) {
						foreach ( $block['attrs']['items'] as $index => $item ) {
							if ( ! is_array( $item ) || ! isset( $item['saveToLibrary'] ) || true !== $item['saveToLibrary'] ) { continue; }
							$values = links_resources_library_values( $item );
							if ( is_wp_error( $values ) ) {
								++$report['skipped'];
								$fields = array();
								foreach ( array( 'text', 'url', 'source' ) as $field ) {
									$value = $item[ $field ] ?? null;
									if ( ! is_string( $value ) || null === links_resources_trim( $value ) || '' === links_resources_trim( $value ) || ( 'url' === $field && '' === links_resources_resource_href( $value ) ) ) { $fields[] = $field; }
								}
								$report['issues'][] = array( 'code' => 'invalid_resource', 'item' => $index + 1, 'fields' => $fields );
								continue;
							}
							$result = $repository->insert( $values );
							if ( is_wp_error( $result ) ) {
								++$report['failed'];
								$report['issues'][] = array( 'code' => $result->get_error_code(), 'item' => $index + 1 );
							} else { ++$report[ $result['reused'] ? 'reused' : 'inserted' ]; }
						}
					}
					// Do not resolve core/block references or synced patterns.
					if ( ! empty( $block['innerBlocks'] ) ) { $visit( $block['innerBlocks'] ); }
				}
			};
			$visit( parse_blocks( $snapshot ) );
		} catch ( Throwable $error ) {
			++$report['failed'];
			$report['issues'][] = array( 'code' => 'export_failed' );
		}
	}
	if ( $report['failed'] || $report['skipped'] ) { $report['status'] = $report['inserted'] + $report['reused'] > 0 ? 'partial' : 'failed'; }
	links_resources_export_reports()[ $request ] = $report;
}

function links_resources_export_response( $response, $server, $request ) {
	$reports = links_resources_export_reports();
	if ( ! $reports->contains( $request ) ) { return $response; }
	$report = $reports[ $request ];
	$reports->detach( $request );
	if ( ! is_wp_error( $response ) && $response->get_status() < 400 ) {
		$data = $response->get_data();
		if ( is_array( $data ) ) { $data['links_resources_export'] = $report; $response->set_data( $data ); }
	}
	return $response;
}
add_action( 'rest_after_insert_post', 'links_resources_export_after_insert', 10, 2 );
add_action( 'rest_after_insert_page', 'links_resources_export_after_insert', 10, 2 );
add_filter( 'rest_post_dispatch', 'links_resources_export_response', 10, 3 );
