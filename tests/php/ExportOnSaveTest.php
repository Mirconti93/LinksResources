<?php
/** Native REST save/export integration tests. @group export-on-save */
class LinksResourcesExportOnSaveTest extends WP_UnitTestCase {
	private $prefix;
	private $table;
	private $repository;
	private $user;

	public function set_up() {
		parent::set_up();
		global $wpdb, $wp_rest_server;
		$this->prefix = $wpdb->prefix;
		$wpdb->prefix = 'wptests_export_' . bin2hex( random_bytes( 4 ) ) . '_';
		$this->table = $wpdb->prefix . 'links_resources_library';
		$this->assertTrue( links_resources_install_library() );
		$this->repository = new Links_Resources_Library();
		$this->user = self::factory()->user->create( array( 'role' => 'editor' ) );
		wp_set_current_user( $this->user );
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

	private function item( $overrides = array() ) {
		return array_merge( array( 'text' => 'Risorsa', 'url' => 'https://example.com/a', 'source' => 'Fonte', 'saveToLibrary' => true ), $overrides );
	}
	private function content( $items ) {
		return '<!-- wp:links-resources/list ' . wp_json_encode( array( 'title' => 'Risorse', 'items' => $items, 'openInNewTab' => true ) ) . ' /-->';
	}
	private function save( $content, $id = 0, $marker = true, $nonce = true, $extra = array() ) {
		$request = new WP_REST_Request( 'POST', '/wp/v2/pages' . ( $id ? '/' . $id : '' ) );
		$request->set_header( 'X-WP-Nonce', $nonce ? wp_create_nonce( 'wp_rest' ) : 'invalid' );
		if ( $marker ) { $request->set_header( 'X-Links-Resources-Export', '1' ); }
		foreach ( array_merge( array( 'title' => 'Test export', 'content' => $content, 'status' => 'draft' ), $extra ) as $key => $value ) { $request->set_param( $key, $value ); }
		$response = rest_do_request( $request );
		return apply_filters( 'rest_post_dispatch', $response, rest_get_server(), $request );
	}

	public function test_draft_publish_update_and_retry_are_idempotent_and_preserve_flags() {
		$content = $this->content( array( $this->item() ) );
		$response = $this->save( $content );
		$this->assertSame( 201, $response->get_status() );
		$data = $response->get_data();
		$this->assertSame( 1, $data['links_resources_export']['inserted'] );
		$id = $data['id'];
		foreach ( array( 'publish', 'publish' ) as $status ) {
			$data = $this->save( $content, $id, true, true, array( 'status' => $status ) )->get_data();
			$this->assertSame( 1, $data['links_resources_export']['reused'] );
			$this->assertSame( 'success', $data['links_resources_export']['status'] );
		}
		$stored = parse_blocks( get_post( $id )->post_content )[0]['attrs'];
		$this->assertTrue( $stored['items'][0]['saveToLibrary'] );
		$this->assertTrue( $stored['openInNewTab'] );
		$this->assertSame( 1, $this->repository->search()['total'] );
		$this->assertFalse( metadata_exists( 'post', $id, 'links_resources_export' ) );
		$this->save( $this->content( array( $this->item( array( 'text' => 'Modificata' ) ) ) ), $id );
		$this->assertSame( 2, $this->repository->search()['total'] );
		$this->save( $this->content( array( $this->item( array( 'saveToLibrary' => false ) ) ) ), $id );
		$this->assertSame( 2, $this->repository->search()['total'] );
	}

	public function test_native_post_save_exports_too() {
		$request = new WP_REST_Request( 'POST', '/wp/v2/posts' );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$request->set_header( 'X-Links-Resources-Export', '1' );
		$request->set_param( 'title', 'Post test' );
		$request->set_param( 'content', $this->content( array( $this->item() ) ) );
		$response = apply_filters( 'rest_post_dispatch', rest_do_request( $request ), rest_get_server(), $request );
		$this->assertSame( 201, $response->get_status() );
		$this->assertSame( 1, $response->get_data()['links_resources_export']['inserted'] );
	}

	public function test_unmarked_saves_autosaves_revisions_and_direct_updates_never_export() {
		$content = $this->content( array( $this->item() ) );
		$data = $this->save( $content, 0, false )->get_data();
		$id = $data['id'];
		$this->assertArrayNotHasKey( 'links_resources_export', $data );
		wp_update_post( array( 'ID' => $id, 'post_content' => $content . 'revision' ) );
		wp_save_post_revision( $id );
		$request = new WP_REST_Request( 'POST', '/wp/v2/pages/' . $id . '/autosaves' );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$request->set_header( 'X-Links-Resources-Export', '1' );
		$request->set_param( 'content', $content . 'autosave' );
		$response = rest_do_request( $request );
		$this->assertLessThan( 400, $response->get_status() );
		$this->assertArrayNotHasKey( 'links_resources_export', $response->get_data() );
		$this->assertSame( 0, $this->repository->search()['total'] );
	}

	public function test_export_uses_persisted_content_not_request_payload_and_never_resolves_references() {
		$persisted = '<!-- wp:group --><div>' . $this->content( array( $this->item( array( 'text' => 'Persistita' ) ) ) ) . '</div><!-- /wp:group -->';
		$persisted .= $this->content( array( $this->item( array( 'text' => 'Secondo blocco' ) ) ) );
		$reference = self::factory()->post->create( array( 'post_type' => 'wp_block', 'post_content' => $this->content( array( $this->item( array( 'text' => 'Riferimento escluso' ) ) ) ) ) );
		$persisted .= '<!-- wp:block {"ref":' . $reference . '} /-->';
		$filter = static function ( $post ) use ( $persisted ) { $post->post_content = $persisted; return $post; };
		add_filter( 'rest_pre_insert_page', $filter );
		try { $data = $this->save( $this->content( array( $this->item( array( 'text' => 'Solo richiesta' ) ) ) ) )->get_data(); }
		finally { remove_filter( 'rest_pre_insert_page', $filter ); }
		$this->assertSame( 2, $data['links_resources_export']['inserted'] );
		$this->assertSame( 0, $this->repository->search( 'Solo richiesta' )['total'] );
		$this->assertSame( 0, $this->repository->search( 'Riferimento escluso' )['total'] );
		$this->assertSame( 1, $this->repository->search( 'Persistita' )['total'] );
	}

	public function test_invalid_selected_rows_are_reported_and_partial_success_does_not_destroy_them() {
		$items = array( $this->item(), $this->item( array( 'text' => '', 'url' => 'javascript:alert(1)' ) ), $this->item( array( 'saveToLibrary' => false, 'text' => 'Not selected' ) ), $this->item( array( 'saveToLibrary' => 'true', 'text' => 'Not boolean' ) ) );
		$data = $this->save( $this->content( $items ) )->get_data();
		$report = $data['links_resources_export'];
		$this->assertSame( 'partial', $report['status'] );
		$this->assertSame( 1, $report['inserted'] );
		$this->assertSame( 1, $report['skipped'] );
		$this->assertSame( array( 'text', 'url' ), $report['issues'][0]['fields'] );
		$stored = parse_blocks( get_post( $data['id'] )->post_content )[0]['attrs']['items'];
		$this->assertSame( '', $stored[1]['text'] );
		$this->assertTrue( $stored[1]['saveToLibrary'] );
		$this->assertSame( 1, $this->repository->search()['total'] );
	}

	public function test_native_save_failure_and_unauthorized_requests_do_not_export() {
		$content = $this->content( array( $this->item() ) );
		$this->assertSame( 400, $this->save( $content, 0, true, true, array( 'status' => 'invalid' ) )->get_status() );
		$id = self::factory()->post->create( array( 'post_type' => 'page', 'post_author' => $this->user ) );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'subscriber' ) ) );
		$this->assertGreaterThanOrEqual( 400, $this->save( $content, $id )->get_status() );
		wp_set_current_user( 0 );
		$this->assertGreaterThanOrEqual( 400, $this->save( $content, $id )->get_status() );
		$this->assertSame( 0, $this->repository->search()['total'] );
	}

	public function test_nonce_failure_cannot_export_even_when_internal_dispatch_bypasses_cookie_authentication() {
		$data = $this->save( $this->content( array( $this->item() ) ), 0, true, false )->get_data();
		$this->assertSame( 'failed', $data['links_resources_export']['status'] );
		$this->assertSame( 'export_forbidden', $data['links_resources_export']['issues'][0]['code'] );
		$this->assertSame( 0, $this->repository->search()['total'] );
	}

	public function test_partial_database_failure_keeps_successes_and_reports_each_failed_copy() {
		$table = $this->table;
		$filter = static function ( $sql ) use ( $table ) {
			if ( 0 === strpos( $sql, 'INSERT INTO `' . $table . '`' ) && false !== strpos( $sql, 'Failing resource' ) ) {
				return str_replace( '`' . $table . '`', '`' . $table . '_unavailable`', $sql );
			}
			return $sql;
		};
		add_filter( 'query', $filter );
		try {
			$response = $this->save( $this->content( array( $this->item(), $this->item( array( 'text' => 'Failing resource' ) ) ) ) );
		} finally { remove_filter( 'query', $filter ); }
		$this->assertSame( 201, $response->get_status() );
		$data = $response->get_data();
		$this->assertSame( 'partial', $data['links_resources_export']['status'] );
		$this->assertSame( 1, $data['links_resources_export']['inserted'] );
		$this->assertSame( 1, $data['links_resources_export']['failed'] );
		$this->assertSame( 1, $this->repository->search()['total'] );
		$stored = parse_blocks( get_post( $data['id'] )->post_content )[0]['attrs']['items'];
		$this->assertTrue( $stored[1]['saveToLibrary'] );
		$this->assertSame( 'Failing resource', $stored[1]['text'] );
	}

	public function test_library_error_preserves_native_page_and_retry_without_changes_works() {
		global $wpdb;
		$content = $this->content( array( $this->item() ) );
		$wpdb->query( "DROP TABLE `{$this->table}`" );
		$response = $this->save( $content );
		$this->assertSame( 201, $response->get_status() );
		$data = $response->get_data();
		$this->assertSame( 'failed', $data['links_resources_export']['status'] );
		$this->assertSame( 'draft', get_post_status( $data['id'] ) );
		$this->assertTrue( parse_blocks( get_post( $data['id'] )->post_content )[0]['attrs']['items'][0]['saveToLibrary'] );
		$this->assertTrue( links_resources_install_library() );
		$retry = $this->save( $content, $data['id'] )->get_data();
		$this->assertSame( 1, $retry['links_resources_export']['inserted'] );
		$this->assertArrayNotHasKey( 'links_resources_export', $this->save( $content, $data['id'], false )->get_data() );
	}
}
