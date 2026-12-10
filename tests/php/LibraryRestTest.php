<?php
/** Read-only REST integration tests. @group library-rest */
class LinksResourcesLibraryRestTest extends WP_UnitTestCase {
	private $prefix;
	private $table;
	private $repository;

	public function set_up() {
		parent::set_up();
		global $wpdb, $wp_rest_server;
		$this->prefix = $wpdb->prefix;
		$wpdb->prefix = 'wptests_rest_' . bin2hex( random_bytes( 4 ) ) . '_';
		$this->table = $wpdb->prefix . 'links_resources_library';
		$this->assertTrue( links_resources_install_library() );
		$this->repository = new Links_Resources_Library();
		$wp_rest_server = new WP_REST_Server();
		do_action( 'rest_api_init' );
	}

	public function tear_down() {
		global $wpdb, $wp_rest_server;
		$wpdb->query( "DROP TABLE IF EXISTS `{$this->table}`" );
		$wpdb->prefix = $this->prefix;
		$wp_rest_server = null;
		wp_set_current_user( 0 );
		parent::tear_down();
	}

	private function request( $params = array(), $method = 'GET' ) {
		$request = new WP_REST_Request( $method, '/links-resources/v1/links' );
		foreach ( $params as $key => $value ) { $request->set_param( $key, $value ); }
		return rest_do_request( $request );
	}

	private function authorize( $role = 'author' ) {
		wp_set_current_user( self::factory()->user->create( array( 'role' => $role ) ) );
	}

	public function test_denies_anonymous_and_subscriber_without_returning_the_catalog() {
		$this->repository->insert( array( 'text' => 'Segreto', 'url' => 'https://example.com', 'source' => 'Privata' ) );
		wp_set_current_user( 0 );
		$response = $this->request();
		$this->assertSame( 401, $response->get_status() );
		$this->assertArrayNotHasKey( 'items', $response->get_data() );
		$this->authorize( 'subscriber' );
		$response = $this->request();
		$this->assertSame( 403, $response->get_status() );
		$this->assertStringNotContainsString( 'Segreto', wp_json_encode( $response->get_data() ) );
		$this->assertSame( 1, $this->repository->search()['total'] );
	}

	public function test_author_searches_three_fields_and_paginates_without_exposing_internal_fingerprints() {
		$this->authorize();
		for ( $i = 0; $i < 25; ++$i ) {
			$this->repository->insert( array( 'text' => 'Voce ' . $i, 'url' => 'https://example.com/' . $i, 'source' => 'Fonte' ) );
		}
		$response = $this->request();
		$this->assertSame( 200, $response->get_status() );
		$first = $response->get_data();
		$this->assertCount( 20, $first['items'] );
		$this->assertSame( 25, $first['total'] );
		$this->assertSame( 2, $first['totalPages'] );
		$this->assertSame( 20, $first['perPage'] );
		$this->assertSame( array( 'id', 'text', 'url', 'source' ), array_keys( $first['items'][0] ) );
		$this->assertSame( 'Voce 24', $first['items'][0]['text'] );
		$second = $this->request( array( 'page' => '2' ) )->get_data();
		$this->assertCount( 5, $second['items'] );
		$this->assertSame( 2, $second['page'] );
		foreach ( array( 'Voce 24' => 1, 'example.com' => 25, 'Fonte' => 25, 'inesistente' => 0 ) as $term => $count ) {
			$this->assertSame( $count, $this->request( array( 'search' => $term ) )->get_data()['total'] );
		}
	}

	public function test_invalid_parameters_are_rejected() {
		$this->authorize();
		foreach ( array( 0, -1, 'x', '1.5', array( 1 ), PHP_INT_MAX ) as $page ) {
			$this->assertSame( 400, $this->request( array( 'page' => $page ) )->get_status() );
		}
		$this->assertSame( 400, $this->request( array( 'search' => array( 'x' ) ) )->get_status() );
	}

	public function test_literal_markup_and_sql_payloads_are_data_and_order_is_not_client_controlled() {
		$this->authorize();
		$payload = "<img src=x onerror=alert(1)> %_ ' OR 1=1 --";
		$this->repository->insert( array( 'text' => $payload, 'url' => 'https://example.com', 'source' => '<script>source</script>' ) );
		$response = $this->request( array( 'search' => "' OR 1=1 --", 'orderby' => 'id; DROP TABLE users', 'order' => 'ASC' ) );
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( $payload, $response->get_data()['items'][0]['text'] );
		$this->assertSame( 1, $response->get_data()['total'] );
		$this->assertSame( 0, $this->request( array( 'search' => "'; DROP TABLE users; --" ) )->get_data()['total'] );
	}

	public function test_missing_database_table_returns_error_not_an_empty_success() {
		global $wpdb;
		$this->authorize();
		$wpdb->query( "DROP TABLE `{$this->table}`" );
		$response = $this->request();
		$this->assertSame( 503, $response->get_status() );
		$this->assertSame( 'library_unavailable', $response->get_data()['code'] );
		$this->assertArrayNotHasKey( 'items', $response->get_data() );
		$this->assertStringNotContainsString( $this->table, wp_json_encode( $response->get_data() ) );
	}

	public function test_no_write_routes_even_for_administrators() {
		$this->authorize( 'administrator' );
		foreach ( array( 'POST', 'PUT', 'PATCH', 'DELETE' ) as $method ) {
			$this->assertSame( 404, $this->request( array( 'text' => 'Injected' ), $method )->get_status() );
		}
		$this->assertSame( 0, $this->repository->search()['total'] );
	}
}
