<?php
/** Real database library tests. @group library-db */
class LinksResourcesLibraryDbTest extends WP_UnitTestCase {
	private $prefix;
	private $original_prefix;
	private $table;
	private $repository;

	public function set_up() {
		parent::set_up();
		// Real tables are required: temporary tables are invisible to other connections.
		remove_filter( 'query', array( $this, '_create_temporary_tables' ) );
		remove_filter( 'query', array( $this, '_drop_temporary_tables' ) );
		global $wpdb;
		$this->original_prefix = $wpdb->prefix;
		$this->prefix = 'wptests_lr_' . bin2hex( random_bytes( 4 ) ) . '_';
		// Override only the plugin table prefix; core test tables remain unchanged.
		$wpdb->prefix = $this->prefix;
		$this->table = $this->prefix . 'links_resources_library';
		$this->assertTrue( links_resources_install_library() );
		$this->repository = new Links_Resources_Library();
	}

	public function tear_down() {
		global $wpdb;
		$wpdb->query( "DROP TABLE IF EXISTS `{$this->table}`" );
		$wpdb->prefix = $this->original_prefix;
		wp_set_current_user( 0 );
		parent::tear_down();
	}

	private function item( $overrides = array() ) {
		return array_merge( array( 'text' => 'Caffè 😀', 'url' => 'https://example.com/a?x=1&y=2', 'source' => 'Fonte' ), $overrides );
	}

	public function test_schema_repeated_migration_and_retention() {
		global $wpdb;
		$insert = $this->repository->insert( $this->item() );
		$this->assertFalse( is_wp_error( $insert ), $wpdb->last_error . ' charset=' . $wpdb->charset . ' ' . $wpdb->get_var( "SHOW CREATE TABLE `{$this->table}`", 1 ) );
		$this->assertTrue( links_resources_install_library() );
		$this->assertSame( LINKS_RESOURCES_DB_VERSION, get_option( 'links_resources_db_version' ) );
		$search = $this->repository->search();
		$this->assertIsArray( $search, $wpdb->last_error );
		$this->assertSame( 1, $search['total'] );
		$this->assertSame( $this->prefix . 'links_resources_library', $this->table );
		$columns = $wpdb->get_results( "SHOW FULL COLUMNS FROM `{$this->table}`", OBJECT_K );
		$this->assertSame( 'ascii_bin', $columns['fingerprint']->Collation );
		$this->assertSame( 'longtext', $columns['text']->Type );
		$this->assertSame( 'longtext', $columns['url']->Type );
		$this->assertSame( 'longtext', $columns['source']->Type );
		do_action( 'deactivate_links-resources/links-resources.php', false );
		$this->assertSame( 1, $this->repository->search()['total'] );
		$this->assertFalse( file_exists( dirname( __DIR__, 2 ) . '/uninstall.php' ) );
	}

	public function test_exact_trimmed_identity_unicode_and_independent_copies() {
		$item = $this->item();
		$first = $this->repository->insert( $item );
		$this->assertFalse( $first['reused'] );
		$trimmed = array_map( static function ( $value ) { return "\xc2\xa0\t" . $value . "\xef\xbb\xbf\n"; }, $item );
		$again = $this->repository->insert( $trimmed );
		$this->assertSame( $first['id'], $again['id'] );
		$this->assertTrue( $again['reused'] );
		foreach ( array( array( 'text' => 'caffè 😀' ), array( 'text' => 'Caffe 😀' ), array( 'source' => 'Altra fonte' ), array( 'url' => 'https://example.com/a?x=1&y=3' ), array( 'text' => 'Caffè  😀' ) ) as $change ) {
			$copy = $this->repository->insert( $this->item( $change ) );
			$this->assertFalse( is_wp_error( $copy ) );
			$this->assertNotSame( $first['id'], $copy['id'] );
		}
		$result = $this->repository->search();
		$this->assertSame( 6, $result['total'] );
		$this->assertSame( 6, $this->repository->search( '😀' )['total'] );
		$this->assertSame( array_merge( array( 'id' => $first['id'] ), $item ), $result['items'][5] );
	}

	public function test_validation_and_shared_url_corpus() {
		foreach ( array( null, false, array(), $this->item( array( 'text' => '' ) ), $this->item( array( 'source' => array() ) ), $this->item( array( 'url' => null ) ), $this->item( array( 'text' => "\xff" ) ) ) as $item ) {
			$this->assertWPError( $this->repository->insert( $item ) );
		}
		$this->assertSame( 0, $this->repository->search()['total'] );
		$fixtures = json_decode( file_get_contents( dirname( __DIR__ ) . '/fixtures/urls.json' ), true );
		foreach ( $fixtures as $fixture ) {
			$this->assertSame( ! $fixture['valid'], is_wp_error( $this->repository->insert( $this->item( array( 'url' => $fixture['url'] ) ) ) ), $fixture['name'] );
		}
	}

	public function test_search_pagination_fields_and_safe_literals() {
		$ids = array();
		for ( $i = 0; $i < 25; ++$i ) {
			$ids[] = $this->repository->insert( $this->item( array( 'text' => 'Risorsa ' . $i ) ) )['id'];
		}
		$first = $this->repository->search();
		$second = $this->repository->search( '', 2 );
		$this->assertSame( 25, $first['total'] );
		$this->assertSame( 2, $first['totalPages'] );
		$this->assertSame( 20, $first['perPage'] );
		$this->assertCount( 20, $first['items'] );
		$this->assertCount( 5, $second['items'] );
		$this->assertSame( array_reverse( $ids ), array_merge( array_column( $first['items'], 'id' ), array_column( $second['items'], 'id' ) ) );
		$this->assertSame( array(), $this->repository->search( '', 3 )['items'] );
		$this->assertSame( 25, $this->repository->search( 'example.com' )['total'] );
		$this->assertSame( 25, $this->repository->search( 'Fonte' )['total'] );
		$this->assertSame( 1, $this->repository->search( 'Risorsa 24' )['total'] );
		$payload = "<script>alert(1)</script> 100%_\\ ' OR 1=1 --";
		$this->assertFalse( is_wp_error( $this->repository->insert( $this->item( array( 'text' => $payload ) ) ) ) );
		foreach ( array( '100%', '%_', "' OR 1=1 --", '<script>' ) as $term ) {
			$result = $this->repository->search( $term );
			$this->assertSame( 1, $result['total'] );
			$this->assertSame( $payload, $result['items'][0]['text'] );
		}
		$this->assertSame( 0, $this->repository->search( "'; DROP TABLE links_resources_library; --" )['total'] );
		$this->assertSame( 26, $this->repository->search()['total'] );
		foreach ( array( 0, -1, '1', 1.5, PHP_INT_MAX ) as $page ) {
			$this->assertWPError( $this->repository->search( '', $page ) );
		}
		$this->assertWPError( $this->repository->search( array() ) );
	}

	public function test_conflicting_fingerprint_is_not_silently_reused() {
		global $wpdb;
		$item = $this->item();
		$json = wp_json_encode( array_values( $item ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS );
		$wpdb->insert( $this->table, array_merge( $item, array( 'text' => 'Different', 'fingerprint' => hash( 'sha256', $json ) ) ) );
		$result = $this->repository->insert( $item );
		$this->assertWPError( $result );
		$this->assertSame( 'library_fingerprint_conflict', $result->get_error_code() );
		$this->assertSame( 'Different', $this->repository->search()['items'][0]['text'] );
	}

	public function test_database_failure_is_controlled_and_migration_is_not_falsely_recorded() {
		global $wpdb;
		$wpdb->query( "DROP TABLE `{$this->table}`" );
		$this->assertWPError( $this->repository->search() );
		$this->assertWPError( $this->repository->insert( $this->item() ) );
		// A view at the table name prevents CREATE TABLE, exercising real DDL failure.
		$wpdb->query( "CREATE VIEW `{$this->table}` AS SELECT 1 AS dummy" );
		delete_option( 'links_resources_db_version' );
		try {
			$this->assertWPError( links_resources_install_library() );
			$this->assertFalse( get_option( 'links_resources_db_version' ) );
		} finally {
			$wpdb->query( "DROP VIEW `{$this->table}`" );
		}
		$this->assertTrue( links_resources_install_library() );
	}

	public function test_upgrade_is_restricted_and_network_activation_is_refused() {
		delete_option( 'links_resources_db_version' );
		wp_set_current_user( 0 );
		links_resources_maybe_upgrade_library();
		$this->assertFalse( get_option( 'links_resources_db_version' ) );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'subscriber' ) ) );
		links_resources_maybe_upgrade_library();
		$this->assertFalse( get_option( 'links_resources_db_version' ) );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$this->assertTrue( links_resources_maybe_upgrade_library() );
		$this->assertNull( links_resources_maybe_upgrade_library() );
		$this->expectException( WPDieException::class );
		links_resources_activate( true );
	}

	public function test_concurrent_inserts_use_distinct_connections_and_wait_on_the_unique_index() {
		global $wpdb;
		$workers = array();
		$connections = array();
		try {
			foreach ( array( 'hold', 'normal' ) as $mode ) {
				$process = proc_open( array( PHP_BINARY, __DIR__ . '/concurrent-insert.php', $this->prefix, $mode ), array( 0 => array( 'pipe', 'r' ), 1 => array( 'pipe', 'w' ), 2 => array( 'pipe', 'w' ) ), $pipes );
				$this->assertIsResource( $process );
				stream_set_timeout( $pipes[1], 15 );
				$ready = trim( fgets( $pipes[1] ) );
				$workers[] = array( $process, $pipes );
				$this->assertMatchesRegularExpression( '/^READY [0-9]+$/', $ready );
				$connections[] = (int) substr( $ready, 6 );
			}
			$this->assertNotSame( $connections[0], $connections[1] );
			fwrite( $workers[0][1][0], "GO\n" );
			$first = json_decode( fgets( $workers[0][1][1] ), true );
			$this->assertFalse( $first['reused'] );
			fwrite( $workers[1][1][0], "GO\n" );
			$waiting = false;
			$deadline = microtime( true ) + 8;
			do {
				$waiting = (bool) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM information_schema.INNODB_LOCK_WAITS w JOIN information_schema.INNODB_TRX t ON w.requesting_trx_id = t.trx_id WHERE t.trx_mysql_thread_id = %d', $connections[1] ) );
				if ( ! $waiting ) { usleep( 100000 ); }
			} while ( ! $waiting && microtime( true ) < $deadline );
			$this->assertTrue( $waiting, 'Second connection must block on the first uncommitted insert.' );
			fwrite( $workers[0][1][0], "COMMIT\n" );
			$second = json_decode( fgets( $workers[1][1][1] ), true );
			$this->assertTrue( $second['reused'] );
			$this->assertSame( $first['id'], $second['id'] );
			// The PHPUnit connection has a repeatable-read snapshot predating the
			// workers. Verify committed data on a fresh independent connection.
			$reader = new wpdb( DB_USER, DB_PASSWORD, DB_NAME, DB_HOST );
			$reader->prefix = $this->prefix;
			try {
				$this->assertSame( 1, ( new Links_Resources_Library( $reader ) )->search()['total'] );
			} finally {
				$reader->close();
			}
		} finally {
			foreach ( $workers as list( $process, $pipes ) ) {
				fclose( $pipes[0] );
				fclose( $pipes[1] );
				$error = stream_get_contents( $pipes[2] );
				fclose( $pipes[2] );
				$this->assertSame( 0, proc_close( $process ), $error );
			}
		}
	}
}
