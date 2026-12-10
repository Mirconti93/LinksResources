<?php
/** Installed ZIP and exact native WordPress/PHP baseline checks. @group compatibility */
class LinksResourcesCompatibilityTest extends WP_UnitTestCase {
	public function test_exact_supported_pair_and_no_separate_gutenberg_plugin() {
		global $wp_version;
		$pairs = json_decode( file_get_contents( dirname( __DIR__ ) . '/environment/versions.json' ), true );
		$profile = getenv( 'LINKS_RESOURCES_TEST_PROFILE' ) ?: 'legacy';
		$this->assertArrayHasKey( $profile, $pairs );
		$this->assertSame( $pairs[ $profile ]['wordpress'], $wp_version, 'Wrong WordPress for ' . $profile );
		$this->assertSame( $pairs[ $profile ]['php'], PHP_VERSION, 'Wrong PHP for ' . $profile );
		$this->assertNotContains( 'gutenberg/gutenberg.php', get_option( 'active_plugins', array() ) );
		$manifest = json_decode( file_get_contents( dirname( __DIR__, 2 ) . '/composer.json' ), true );
		$this->assertSame( $manifest['require-dev']['phpunit/phpunit'], PHPUnit\Runner\Version::id(), 'Rebuild an outdated test-tools container.' );
		$this->assertSame( hash_file( 'sha256', dirname( __DIR__, 2 ) . '/composer.lock' ), hash_file( 'sha256', '/tools/composer.lock' ), 'Both profiles must install the same committed Composer lock.' );
	}

	public function test_installed_zip_has_native_handles_and_does_not_require_node_on_the_site() {
		$bootstrap = getenv( 'LINKS_RESOURCES_TEST_PLUGIN' );
		$this->assertNotEmpty( $bootstrap, 'Compatibility must run against an installed ZIP, not the source tree.' );
		$plugin = dirname( $bootstrap );
		$this->assertFileExists( $plugin . '/build/block.json' );
		$this->assertFileDoesNotExist( $plugin . '/package.json' );
		$this->assertDirectoryDoesNotExist( $plugin . '/node_modules' );
		$this->assertDirectoryDoesNotExist( $plugin . '/src' );
		$this->assertDirectoryDoesNotExist( $plugin . '/tests' );
		$this->assertDirectoryDoesNotExist( $plugin . '/.walden' );
		$block = WP_Block_Type_Registry::get_instance()->get_registered( 'links-resources/list' );
		$this->assertInstanceOf( WP_Block_Type::class, $block );
		$this->assertSame( 3, $block->api_version );
		$this->assertTrue( $block->is_dynamic() );
		$this->assertCount( 1, $block->editor_script_handles );
		$handle = $block->editor_script_handles[0];
		$this->assertTrue( wp_script_is( $handle, 'registered' ) );
		$asset = require $plugin . '/build/index.asset.php';
		$this->assertNotContains( 'react-jsx-runtime', $asset['dependencies'] );
		foreach ( $asset['dependencies'] as $dependency ) {
			$this->assertTrue( wp_script_is( $dependency, 'registered' ), 'Missing native script handle: ' . $dependency );
		}
		$this->assertEmpty( $block->script_handles );
		$this->assertEmpty( $block->view_script_handles );
		$html = render_block( array( 'blockName' => 'links-resources/list', 'attrs' => array( 'items' => array( array( 'text' => '<script>alert(1)</script>', 'source' => 'Fonte', 'url' => 'https://example.com' ) ) ), 'innerBlocks' => array(), 'innerContent' => array(), 'innerHTML' => '' ) );
		$this->assertStringContainsString( '&lt;script&gt;', $html );
		$this->assertStringNotContainsString( '<script', $html );
		$this->assertStringContainsString( '<ul><li><a ', $html );
		$this->assertFalse( wp_script_is( $handle, 'enqueued' ), 'Editor JavaScript must not be enqueued by frontend rendering.' );
	}
}
