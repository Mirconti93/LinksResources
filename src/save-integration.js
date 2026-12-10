import apiFetch from '@wordpress/api-fetch';
import { select, dispatch } from '@wordpress/data';
import { speak } from '@wordpress/a11y';
import { __ } from '@wordpress/i18n';

const MARKER = 'X-Links-Resources-Export';
let installed = false;

// Only exact native routes belonging to the current document qualify.
function isExplicitSave( options, editor, postType ) {
	if (
		! editor?.isSavingPost() ||
		editor.isAutosavingPost() ||
		! [ 'post', 'page' ].includes( editor.getCurrentPostType() ) ||
		! [ 'POST', 'PUT' ].includes(
			( options.method || 'GET' ).toUpperCase()
		) ||
		options.parse === false
	) {
		return false;
	}
	const namespace = postType?.rest_namespace || 'wp/v2';
	const base = postType?.rest_base;
	if ( ! base || namespace !== 'wp/v2' ) {
		return false;
	}
	let path = options.path;
	if ( ! path && options.url && window.wpApiSettings?.root ) {
		const root = new URL( window.wpApiSettings.root );
		const url = new URL( options.url );
		if (
			url.origin !== root.origin ||
			! url.pathname.startsWith( root.pathname )
		) {
			return false;
		}
		path = '/' + url.pathname.slice( root.pathname.length );
	}
	if ( typeof path !== 'string' ) {
		return false;
	}
	path = path.split( '?' )[ 0 ];
	const id = editor.getCurrentPostId();
	return path === `/${ namespace }/${ base }${ id ? `/${ id }` : '' }`;
}

function showReport( report ) {
	if (
		! report ||
		! [ 'success', 'partial', 'failed' ].includes( report.status )
	) {
		return;
	}
	if (
		! report.inserted &&
		! report.reused &&
		! report.skipped &&
		! report.failed
	) {
		return;
	}
	const failed = report.failed > 0;
	const partial = report.skipped > 0;
	let message = __(
		'Pagina salvata. Risorse disponibili nella libreria link.',
		'links-resources'
	);
	if ( failed ) {
		message = __(
			'Pagina salvata, ma alcune risorse non sono state esportate nella libreria. Riprova con un nuovo salvataggio esplicito.',
			'links-resources'
		);
	} else if ( partial ) {
		message = __(
			'Pagina salvata. Le voci incomplete non sono state esportate: correggi testo, URL e fonte delle voci segnalate.',
			'links-resources'
		);
	}
	const fields = [
		...new Set(
			( report.issues || [] )
				.flatMap( ( issue ) => issue.fields || [] )
				.filter( ( field ) =>
					[ 'text', 'url', 'source' ].includes( field )
				)
		),
	];
	if ( fields.length ) {
		const labels = {
			text: __( 'testo', 'links-resources' ),
			url: 'URL',
			source: __( 'fonte', 'links-resources' ),
		};
		message +=
			' ' + fields.map( ( field ) => labels[ field ] ).join( ', ' );
	}
	let severity = 'success';
	if ( failed ) {
		severity = 'error';
	} else if ( partial ) {
		severity = 'warning';
	}
	dispatch( 'core/notices' ).createNotice( severity, message, {
		id: 'links-resources-export',
		isDismissible: true,
		actions: failed
			? [
					{
						label: __(
							'Salva di nuovo la pagina',
							'links-resources'
						),
						onClick: () =>
							dispatch( 'core/editor' ).savePost( {
								isAutosave: false,
							} ),
					},
			  ]
			: [],
	} );
	speak( message, failed ? 'assertive' : 'polite' );
}

export function createSaveMiddleware() {
	return async ( options, next ) => {
		let marked = false;
		try {
			const editor = select( 'core/editor' );
			const postType = editor
				? select( 'core' )?.getPostType( editor.getCurrentPostType() )
				: null;
			marked = isExplicitSave( options, editor, postType );
		} catch {
			/* Invalid URLs must never acquire a marker. */
		}
		const headers = { ...options.headers };
		// Never allow a caller-provided marker on autosaves, revisions or unrelated entities.
		for ( const name of Object.keys( headers ) ) {
			if ( name.toLowerCase() === MARKER.toLowerCase() ) {
				delete headers[ name ];
			}
		}
		if ( marked ) {
			headers[ MARKER ] = '1';
		}
		const result = await next( { ...options, headers } );
		if ( marked ) {
			// Notification problems cannot turn a persisted page into a failed save.
			try {
				showReport( result?.links_resources_export );
			} catch {
				/* Keep the native save result. */
			}
		}
		return result;
	};
}

export function installSaveIntegration() {
	if ( installed ) {
		return;
	}
	installed = true;
	apiFetch.use( createSaveMiddleware() );
}
