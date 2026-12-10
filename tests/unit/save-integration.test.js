import apiFetch from '@wordpress/api-fetch';
import { select, dispatch } from '@wordpress/data';
import { speak } from '@wordpress/a11y';
import {
	createSaveMiddleware,
	installSaveIntegration,
} from '../../src/save-integration';

jest.mock( '@wordpress/api-fetch', () => ( { use: jest.fn() } ) );
jest.mock( '@wordpress/data', () => ( {
	select: jest.fn(),
	dispatch: jest.fn(),
} ) );
jest.mock( '@wordpress/a11y', () => ( { speak: jest.fn() } ) );
let editor;
let notice;
let save;
beforeEach( () => {
	jest.clearAllMocks();
	editor = {
		isSavingPost: () => true,
		isAutosavingPost: () => false,
		getCurrentPostType: () => 'page',
		getCurrentPostId: () => 12,
	};
	notice = jest.fn();
	save = jest.fn();
	select.mockImplementation( ( store ) =>
		store === 'core/editor'
			? editor
			: {
					getPostType: () => ( {
						rest_base: 'pages',
						rest_namespace: 'wp/v2',
					} ),
			  }
	);
	dispatch.mockImplementation( ( store ) =>
		store === 'core/notices' ? { createNotice: notice } : { savePost: save }
	);
	delete window.wpApiSettings;
} );
const report = ( overrides = {} ) => ( {
	status: 'success',
	inserted: 1,
	reused: 0,
	skipped: 0,
	failed: 0,
	issues: [],
	...overrides,
} );

test( 'installs only once across multiple block instances', () => {
	installSaveIntegration();
	installSaveIntegration();
	expect( apiFetch.use ).toHaveBeenCalledTimes( 1 );
} );

test.each( [ 'POST', 'PUT' ] )(
	'marks only the exact current %s save without changing payload or attributes',
	async ( method ) => {
		const data = Object.freeze( {
			content: 'snapshot',
			items: Object.freeze( [ { saveToLibrary: true } ] ),
		} );
		const options = Object.freeze( {
			path: '/wp/v2/pages/12?_locale=user',
			method,
			data,
			headers: { Other: 'kept' },
		} );
		const result = { id: 12, links_resources_export: report() };
		const next = jest.fn().mockResolvedValue( result );
		expect( await createSaveMiddleware()( options, next ) ).toBe( result );
		expect( next.mock.calls[ 0 ][ 0 ] ).toEqual( {
			...options,
			headers: { Other: 'kept', 'X-Links-Resources-Export': '1' },
		} );
		expect( next.mock.calls[ 0 ][ 0 ].data ).toBe( data );
		expect( options.headers ).toEqual( { Other: 'kept' } );
		expect( speak ).toHaveBeenCalledWith(
			expect.stringContaining( 'Pagina salvata' ),
			'polite'
		);
	}
);

test.each( [
	'/wp/v2/pages/13',
	'/wp/v2/pages',
	'/wp/v2/pages/12/autosaves',
	'/wp/v2/pages/12/revisions',
	'/wp/v2/media/12',
	'/wp/v2/posts/12',
	'/links-resources/v1/links',
] )(
	'never marks other entities, autosave or revision route %s',
	async ( path ) => {
		const next = jest.fn().mockResolvedValue( {} );
		await createSaveMiddleware()(
			{
				path,
				method: 'POST',
				headers: { 'x-links-resources-export': '1' },
			},
			next
		);
		expect( next.mock.calls[ 0 ][ 0 ].headers ).toEqual( {} );
	}
);

test.each( [ 'GET', 'DELETE', 'PATCH' ] )(
	'does not mark %s even with editor save state active',
	async ( method ) => {
		const next = jest.fn().mockResolvedValue( {} );
		await createSaveMiddleware()(
			{ path: '/wp/v2/pages/12', method },
			next
		);
		expect( next.mock.calls[ 0 ][ 0 ].headers ).toEqual( {} );
	}
);

test( 'does not mark idle, autosaving or raw-response requests', async () => {
	const middleware = createSaveMiddleware();
	for ( const mode of [ 'idle', 'auto', 'raw' ] ) {
		editor.isSavingPost = () => mode !== 'idle';
		editor.isAutosavingPost = () => mode === 'auto';
		const next = jest.fn().mockResolvedValue( {} );
		await middleware(
			{
				path: '/wp/v2/pages/12',
				method: 'POST',
				parse: mode === 'raw' ? false : true,
			},
			next
		);
		expect( next.mock.calls[ 0 ][ 0 ].headers ).toEqual( {} );
	}
} );

test( 'marks a native creation and same-origin absolute URL, never another origin', async () => {
	const next = jest.fn().mockResolvedValue( {} );
	editor.getCurrentPostId = () => null;
	await createSaveMiddleware()(
		{ path: '/wp/v2/pages', method: 'POST' },
		next
	);
	expect( next.mock.calls.at( -1 )[ 0 ].headers ).toHaveProperty(
		'X-Links-Resources-Export',
		'1'
	);
	editor.getCurrentPostId = () => 12;
	window.wpApiSettings = { root: 'https://site.test/wp-json/' };
	await createSaveMiddleware()(
		{ url: 'https://site.test/wp-json/wp/v2/pages/12', method: 'POST' },
		next
	);
	expect( next.mock.calls.at( -1 )[ 0 ].headers ).toHaveProperty(
		'X-Links-Resources-Export',
		'1'
	);
	await createSaveMiddleware()(
		{ url: 'https://other.test/wp-json/wp/v2/pages/12', method: 'POST' },
		next
	);
	expect( next.mock.calls.at( -1 )[ 0 ].headers ).toEqual( {} );
} );

test( 'keeps a successful page save when export fails, provides only a native explicit retry', async () => {
	const result = {
		id: 12,
		links_resources_export: report( {
			status: 'failed',
			failed: 1,
			inserted: 0,
		} ),
	};
	expect(
		await createSaveMiddleware()(
			{ path: '/wp/v2/pages/12', method: 'POST' },
			() => Promise.resolve( result )
		)
	).toBe( result );
	const [ status, message, options ] = notice.mock.calls[ 0 ];
	expect( status ).toBe( 'error' );
	expect( message ).toContain( 'Pagina salvata' );
	expect( speak ).toHaveBeenLastCalledWith( message, 'assertive' );
	expect( save ).not.toHaveBeenCalled();
	options.actions[ 0 ].onClick();
	expect( save ).toHaveBeenCalledWith( { isAutosave: false } );
} );

test( 'announces incomplete fields and partial success without mutating editor data', async () => {
	const next = jest.fn().mockResolvedValue( {
		links_resources_export: report( {
			status: 'partial',
			skipped: 1,
			issues: [ { fields: [ 'text', 'source' ] } ],
		} ),
	} );
	await createSaveMiddleware()(
		{ path: '/wp/v2/pages/12', method: 'POST' },
		next
	);
	expect( notice.mock.calls[ 0 ][ 0 ] ).toBe( 'warning' );
	expect( notice.mock.calls[ 0 ][ 1 ] ).toContain( 'testo, fonte' );
	expect( notice.mock.calls[ 0 ][ 2 ].actions ).toEqual( [] );
} );

test( 'marks posts and keeps the submitted snapshot independent from subsequent typing', async () => {
	editor.getCurrentPostType = () => 'post';
	select.mockImplementation( ( store ) =>
		store === 'core/editor'
			? editor
			: { getPostType: () => ( { rest_base: 'posts' } ) }
	);
	let finish;
	const next = jest.fn(
		() =>
			new Promise( ( resolve ) => {
				finish = resolve;
			} )
	);
	const data = Object.freeze( { content: 'Persisted snapshot' } );
	const pending = createSaveMiddleware()(
		{ path: '/wp/v2/posts/12', method: 'PUT', data },
		next
	);
	const laterEdits = { content: 'Still typing' };
	expect( next.mock.calls[ 0 ][ 0 ].headers ).toHaveProperty(
		'X-Links-Resources-Export',
		'1'
	);
	expect( next.mock.calls[ 0 ][ 0 ].data ).toBe( data );
	finish( { id: 12, links_resources_export: report() } );
	await pending;
	expect( laterEdits.content ).toBe( 'Still typing' );
	expect( next.mock.calls[ 0 ][ 0 ].data.content ).toBe(
		'Persisted snapshot'
	);
} );

test( 'preserves native failures and ignores unrelated or missing reports', async () => {
	const error = new Error( 'Page save failed' );
	await expect(
		createSaveMiddleware()(
			{ path: '/wp/v2/pages/12', method: 'POST' },
			() => Promise.reject( error )
		)
	).rejects.toBe( error );
	const middleware = createSaveMiddleware();
	await middleware( { path: '/wp/v2/pages/12', method: 'POST' }, () =>
		Promise.resolve( {} )
	);
	await middleware( { path: '/wp/v2/media/12', method: 'POST' }, () =>
		Promise.resolve( { links_resources_export: report() } )
	);
	expect( notice ).not.toHaveBeenCalled();
	expect( speak ).not.toHaveBeenCalled();
} );
