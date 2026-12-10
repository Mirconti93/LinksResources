<?php
/**
 * Dynamic public template; helpers validate and escape every emitted value.
 *
 * @package LinksResources
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped inside the renderer.
echo links_resources_render( $attributes, get_block_wrapper_attributes() );
