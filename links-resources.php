<?php
/**
 * Plugin Name: Links Resources
 * Description: Blocco Gutenberg per liste di link con fonte. Versione in sviluppo.
 * Version: 0.1.0
 * Requires at least: 6.3
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 * Text Domain: links-resources
 *
 * @package LinksResources
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/includes/render-helpers.php';
require_once __DIR__ . '/includes/library-db.php';
require_once __DIR__ . '/includes/library-rest.php';
require_once __DIR__ . '/includes/export-on-save.php';
register_activation_hook( __FILE__, 'links_resources_activate' );
add_action( 'admin_init', 'links_resources_maybe_upgrade_library' );

/** Register only built assets; the repository sources are not a distributable ZIP. */
function links_resources_register_block() {
	if ( file_exists( __DIR__ . '/build/block.json' ) ) {
		register_block_type( __DIR__ . '/build' );
	}
}
add_action( 'init', 'links_resources_register_block' );
