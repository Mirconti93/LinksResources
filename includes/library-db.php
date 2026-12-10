<?php
/** Site-local library persistence. No endpoints or automatic exports. @package LinksResources */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'LINKS_RESOURCES_DB_VERSION', '1' );

/** Validate without sanitizing away literal text or changing URL spelling. */
function links_resources_library_values( $item ) {
	$values = array();
	foreach ( array( 'text', 'url', 'source' ) as $field ) {
		if ( ! is_array( $item ) || ! isset( $item[ $field ] ) || ! is_string( $item[ $field ] ) ) {
			return new WP_Error( 'invalid_resource', __( 'Completa testo, URL e fonte.', 'links-resources' ) );
		}
		$value = links_resources_trim( $item[ $field ] );
		if ( ! is_string( $value ) || '' === $value ) {
			return new WP_Error( 'invalid_resource', __( 'Completa testo, URL e fonte.', 'links-resources' ) );
		}
		$values[ $field ] = $value;
	}
	if ( '' === links_resources_resource_href( $values['url'] ) ) {
		return new WP_Error( 'invalid_resource', __( 'URL non valido.', 'links-resources' ) );
	}
	return $values;
}

/** Errors intentionally do not disclose SQL, database names or stored values. */
function links_resources_library_error() {
	return new WP_Error( 'library_unavailable', __( 'Libreria link non disponibile.', 'links-resources' ) );
}

/** Idempotent schema migration, called only at activation or authorized admin upgrade. */
function links_resources_install_library() {
	global $wpdb;
	$table = $wpdb->prefix . 'links_resources_library';
	$previous = $wpdb->suppress_errors( true );
	try {
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$charset = $wpdb->get_charset_collate();
		dbDelta( "CREATE TABLE $table (
 id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
 text longtext NOT NULL,
 url longtext NOT NULL,
 source longtext NOT NULL,
 fingerprint char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 PRIMARY KEY  (id),
 UNIQUE KEY fingerprint (fingerprint)
) $charset;" );
		$columns = $wpdb->get_col( "SHOW COLUMNS FROM `$table`", 0 );
		if ( $wpdb->last_error || array_diff( array( 'id', 'text', 'url', 'source', 'fingerprint' ), $columns ) ) {
			return links_resources_library_error();
		}
		$indexes = $wpdb->get_results( "SHOW INDEX FROM `$table`", ARRAY_A );
		if ( ! is_array( $indexes ) ) {
			return links_resources_library_error();
		}
		$unique = array_values( array_filter( $indexes, static function ( $index ) {
			return 'fingerprint' === $index['Key_name'];
		} ) );
		if ( $wpdb->last_error || 1 !== count( $unique ) || 'fingerprint' !== $unique[0]['Column_name'] || '0' !== (string) $unique[0]['Non_unique'] || null !== $unique[0]['Sub_part'] ) {
			return links_resources_library_error();
		}
		update_option( 'links_resources_db_version', LINKS_RESOURCES_DB_VERSION, false );
		return LINKS_RESOURCES_DB_VERSION === get_option( 'links_resources_db_version' ) ? true : links_resources_library_error();
	} finally {
		$wpdb->suppress_errors( $previous );
	}
}

function links_resources_activate( $network_wide = false ) {
	if ( $network_wide ) {
		wp_die( esc_html__( 'Attiva Links Resources sul singolo sito, non per tutta la rete.', 'links-resources' ) );
	}
	// Failure must not prevent use of the native block and its local data.
	return links_resources_install_library();
}

function links_resources_maybe_upgrade_library() {
	if ( is_user_logged_in() && current_user_can( 'activate_plugins' ) && LINKS_RESOURCES_DB_VERSION !== get_option( 'links_resources_db_version' ) ) {
		return links_resources_install_library();
	}
}

/** Internal repository: callers enforce capability/nonce at the application boundary. */
class Links_Resources_Library {
	private $db;
	private $table;

	public function __construct( $connection = null ) {
		global $wpdb;
		$this->db = $connection ?: $wpdb;
		$this->table = $this->db->prefix . 'links_resources_library';
	}

	public function insert( $item ) {
		$values = links_resources_library_values( $item );
		if ( is_wp_error( $values ) ) {
			return $values;
		}
		$json = wp_json_encode( array_values( $values ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS );
		if ( false === $json ) {
			return new WP_Error( 'invalid_resource', __( 'Dati non validi.', 'links-resources' ) );
		}
		$fingerprint = hash( 'sha256', $json );
		$previous = $this->db->suppress_errors( true );
		try {
			// The unique index arbitrates concurrent inserts; never update the stored copy.
			// wpdb::insert validates each column's charset independently. A raw Unicode
			// query would be rejected by wpdb for this mixed ASCII/UTF-8 schema.
			$result = $this->db->insert( $this->table, array_merge( $values, array( 'fingerprint' => $fingerprint ) ), array( '%s', '%s', '%s', '%s' ) );
			$stored = $this->db->get_row( $this->db->prepare( "SELECT id, `text`, url, source FROM `{$this->table}` WHERE fingerprint = %s", $fingerprint ), ARRAY_A );
			if ( $this->db->last_error || ! $stored ) {
				return links_resources_library_error();
			}
			foreach ( $values as $field => $value ) {
				if ( $stored[ $field ] !== $value ) {
					return new WP_Error( 'library_fingerprint_conflict', __( 'Conflitto fra le risorse della libreria.', 'links-resources' ) );
				}
			}
			return array( 'id' => (int) $stored['id'], 'reused' => 1 !== $result );
		} finally {
			$this->db->suppress_errors( $previous );
		}
	}

	public function search( $search = '', $page = 1 ) {
		if ( ! is_string( $search ) || ! is_int( $page ) || $page < 1 || $page > intdiv( PHP_INT_MAX, 20 ) ) {
			return new WP_Error( 'invalid_library_query', __( 'Ricerca o pagina non valida.', 'links-resources' ) );
		}
		$previous = $this->db->suppress_errors( true );
		try {
			$like = '%' . $this->db->esc_like( $search ) . '%';
			// Keep SQL ASCII for wpdb's mixed-charset table check, without losing
			// Unicode search terms. LIKE metacharacters were escaped before encoding.
			$encoded = bin2hex( $like );
			$charset = $this->db->charset ?: 'utf8mb4';
			$collate = $this->db->collate;
			if ( ! preg_match( '/^[a-zA-Z0-9_]+$/', $charset ) || ( $collate && ! preg_match( '/^[a-zA-Z0-9_]+$/', $collate ) ) ) {
				return links_resources_library_error();
			}
			$expression = "CONVERT(UNHEX(%s) USING $charset)" . ( $collate ? " COLLATE $collate" : '' );
			$where = $this->db->prepare( "WHERE `text` LIKE $expression OR url LIKE $expression OR source LIKE $expression", $encoded, $encoded, $encoded );
			$total = $this->db->get_var( "SELECT COUNT(*) FROM `{$this->table}` $where" );
			if ( $this->db->last_error || null === $total ) {
				return links_resources_library_error();
			}
			$items = $this->db->get_results( $this->db->prepare( "SELECT id, `text`, url, source FROM `{$this->table}` $where ORDER BY id DESC LIMIT %d OFFSET %d", 20, ( $page - 1 ) * 20 ), ARRAY_A );
			if ( $this->db->last_error || ! is_array( $items ) ) {
				return links_resources_library_error();
			}
			foreach ( $items as &$item ) {
				$item['id'] = (int) $item['id'];
			}
			unset( $item );
			return array( 'items' => $items, 'page' => $page, 'perPage' => 20, 'total' => (int) $total, 'totalPages' => (int) ceil( $total / 20 ) );
		} finally {
			$this->db->suppress_errors( $previous );
		}
	}
}
