<?php
/** Public renderer integration tests on real WordPress. @group render */
class LinksResourcesRenderTest extends WP_UnitTestCase {
	private function item( $overrides = array() ) {
		return array_merge( array( 'text' => 'Risorsa', 'url' => 'https://example.com/articolo?x=1&y=2', 'source' => 'Fonte', 'saveToLibrary' => false ), $overrides );
	}

	private function document( $html ) {
		$document = new DOMDocument();
		$previous = libxml_use_internal_errors( true );
		$document->loadHTML( '<?xml encoding="UTF-8">' . $html );
		libxml_clear_errors();
		libxml_use_internal_errors( $previous );
		return new DOMXPath( $document );
	}

	public function test_shared_url_corpus() {
		$fixtures = json_decode( file_get_contents( dirname( __DIR__ ) . '/fixtures/urls.json' ), true );
		$this->assertCount( 46, $fixtures );
		foreach ( $fixtures as $fixture ) {
			$this->assertSame( $fixture['valid'], '' !== links_resources_resource_href( $fixture['url'] ), $fixture['name'] );
			$html = links_resources_render( array( 'items' => array( $this->item( array( 'url' => $fixture['url'] ) ) ) ) );
			$this->assertSame( $fixture['valid'], '' !== $html, 'Rendered: ' . $fixture['name'] );
		}
	}

	public function test_semantics_order_and_default_navigation() {
		$html = links_resources_render( array( 'title' => 'Risorse', 'items' => array( $this->item(), $this->item( array( 'text' => 'Seconda', 'source' => 'Altra' ) ) ) ) );
		$xpath = $this->document( $html );
		$this->assertSame( 1, $xpath->query( '//h2' )->length );
		$this->assertSame( 'Risorse', $xpath->evaluate( 'string(//h2)' ) );
		$this->assertSame( 2, $xpath->query( '//ul/li' )->length );
		$this->assertSame( 'Risorsa (Fonte)', $xpath->evaluate( 'string(//li[1])' ) );
		$this->assertSame( 'Seconda (Altra)', $xpath->evaluate( 'string(//li[2])' ) );
		$this->assertSame( 'Risorsa', $xpath->evaluate( 'string(//li[1]/a)' ) );
		$this->assertSame( 0, $xpath->query( '//a[@target or @rel or @tabindex]' )->length );
		$this->assertSame( $this->item()['url'], $xpath->evaluate( 'string(//li[1]/a/@href)' ) );
	}

	public function test_new_tab_requires_boolean_true_and_announces_in_link_name() {
		foreach ( array( false, null, 1, 'true', array(), true ) as $value ) {
			$xpath = $this->document( links_resources_render( array( 'openInNewTab' => $value, 'items' => array( $this->item() ) ) ) );
			$this->assertSame( true === $value ? 1 : 0, $xpath->query( '//a[@target="_blank" and @rel="noopener noreferrer"]' )->length );
			if ( true === $value ) {
				$this->assertStringContainsString( '(si apre in una nuova scheda)', $xpath->evaluate( 'string(//a)' ) );
				$this->assertSame( 1, $xpath->query( '//a/span[@class="links-resources-screen-reader-text" and not(@aria-hidden)]' )->length );
			}
		}
	}

	public function test_escapes_all_text_and_cannot_inject_attributes() {
		$payload = '<script>alert("x")</script><img src=x onerror=alert(1)>';
		$xpath = $this->document( links_resources_render( array( 'title' => $payload, 'items' => array( $this->item( array( 'text' => $payload, 'source' => $payload, 'url' => 'https://example.com/" onmouseover="alert(1)' ) ) ) ) ) );
		$this->assertSame( 0, $xpath->query( '//script|//img|//*[@onmouseover or @onerror]' )->length );
		$this->assertSame( $payload, $xpath->evaluate( 'string(//h2)' ) );
		$this->assertSame( $payload, $xpath->evaluate( 'string(//a)' ) );
		$this->assertStringContainsString( '(' . $payload . ')', $xpath->evaluate( 'string(//li)' ) );
	}

	public function test_corrupt_rows_are_filtered_without_losing_valid_rows_or_mutating_input() {
		$bad = array( null, 'broken', false, 1, array(), $this->item( array( 'text' => array() ) ), $this->item( array( 'source' => false ) ), $this->item( array( 'url' => array() ) ), $this->item( array( 'text' => '  ' ) ), $this->item( array( 'source' => "\xc2\xa0" ) ), $this->item( array( 'url' => 'javascript:alert(1)' ) ) );
		$attributes = array( 'title' => array( 'bad' ), 'items' => array_merge( $bad, array( $this->item() ) ) );
		$before = serialize( $attributes );
		$xpath = $this->document( links_resources_render( $attributes ) );
		$this->assertSame( 1, $xpath->query( '//li' )->length );
		$this->assertSame( 0, $xpath->query( '//h2' )->length );
		$this->assertSame( $before, serialize( $attributes ) );
		foreach ( array( null, false, 'bad', array(), array( 'items' => 'bad' ), array( 'title' => 'Hidden', 'items' => $bad ) ) as $value ) {
			$this->assertSame( '', links_resources_render( $value ) );
		}
	}

	public function test_optional_title_and_library_independence() {
		global $wpdb;
		$before = $wpdb->num_queries;
		$plain = links_resources_render( array( 'title' => ' ', 'items' => array( $this->item() ) ) );
		$selected = links_resources_render( array( 'title' => '', 'items' => array( $this->item( array( 'saveToLibrary' => true ) ) ) ) );
		$this->assertSame( $before, $wpdb->num_queries, 'No database/library reads during rendering.' );
		$this->assertSame( $plain, $selected );
		$this->assertStringNotContainsString( '<h2', $plain );
		$this->assertStringNotContainsString( '<script', $plain );
	}

	public function test_real_dynamic_template() {
		$name = 'links-resources/list';
		if ( WP_Block_Type_Registry::get_instance()->is_registered( $name ) ) {
			unregister_block_type( $name );
		}
		// Asset generation is proven by the bootstrap build, not source registration.
		$without_assets = static function ( $metadata ) use ( $name ) {
			if ( $name === $metadata['name'] ) {
				unset( $metadata['editorScript'], $metadata['style'] );
			}
			return $metadata;
		};
		add_filter( 'block_type_metadata', $without_assets );
		try {
			register_block_type( dirname( __DIR__, 2 ) . '/src' );
		} finally {
			remove_filter( 'block_type_metadata', $without_assets );
		}
		try {
			$html = render_block( array( 'blockName' => $name, 'attrs' => array( 'title' => 'Template', 'items' => array( $this->item() ) ), 'innerBlocks' => array(), 'innerHTML' => '', 'innerContent' => array() ) );
			$this->assertStringContainsString( 'wp-block-links-resources-list', $html );
			$this->assertStringContainsString( '<h2>Template</h2>', $html );
			$this->assertStringContainsString( '<ul><li><a ', $html );
		} finally {
			unregister_block_type( $name );
		}
	}
}
