import { __ } from '@wordpress/i18n';

/**
 * Parse a trimmed copy only; never rewrite the author's stored URL.
 *
 * @param {unknown} raw Untrusted stored URL.
 */
export function parseResourceUrl( raw ) {
	const reason = __(
		'Inserisci un URL assoluto HTTP o HTTPS valido.',
		'links-resources'
	);
	if ( typeof raw !== 'string' || ! /^https?:\/\//i.test( raw.trim() ) ) {
		return { valid: false, reason };
	}
	try {
		const parsed = new URL( raw.trim() );
		if (
			! [ 'http:', 'https:' ].includes( parsed.protocol ) ||
			! parsed.hostname
		) {
			return { valid: false, reason };
		}
		return {
			valid: true,
			normalizedUrl: parsed.href,
			hostname: parsed.hostname,
			pathname: parsed.pathname,
		};
	} catch {
		return { valid: false, reason };
	}
}

/**
 * Return a field patch on success, and no field patch on invalid input.
 *
 * @param {unknown} raw         Untrusted stored URL.
 * @param {string}  currentText Text preserved when there is no path.
 */
export function prefillFromUrl( raw, currentText ) {
	const parsed = parseResourceUrl( raw );
	if ( ! parsed.valid ) {
		return { ok: false, error: parsed.reason };
	}
	const source = parsed.hostname.replace( /^www\./i, '' );
	const segments = parsed.pathname.split( '/' ).filter( Boolean );
	if ( ! segments.length ) {
		return {
			ok: true,
			text: currentText,
			source,
			warning: __(
				'Compila manualmente il testo del link.',
				'links-resources'
			),
		};
	}
	let segment = segments[ segments.length - 1 ];
	try {
		segment = decodeURIComponent( segment );
	} catch {
		// Malformed escapes must not discard the author's path segment.
	}
	const [ first, ...rest ] = segment.replace( /-/g, ' ' );
	return { ok: true, text: first.toUpperCase() + rest.join( '' ), source };
}

/**
 * Validate displayable fields without dropping incomplete or malformed data.
 *
 * @param {unknown} item Untrusted row data.
 */
export function validateItem( item ) {
	const value = item && typeof item === 'object' ? item : {};
	const fieldErrors = {};
	if ( typeof value.text !== 'string' || ! value.text.trim() ) {
		fieldErrors.text = __(
			'Inserisci il testo del link.',
			'links-resources'
		);
	}
	const parsed = parseResourceUrl( value.url );
	if ( ! parsed.valid ) {
		fieldErrors.url = parsed.reason;
	}
	if ( typeof value.source !== 'string' || ! value.source.trim() ) {
		fieldErrors.source = __(
			'Inserisci la fonte del link.',
			'links-resources'
		);
	}
	return { valid: Object.keys( fieldErrors ).length === 0, fieldErrors };
}
