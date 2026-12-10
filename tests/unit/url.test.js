import { parseResourceUrl, prefillFromUrl, validateItem } from '../../src/url';
import fixtures from '../fixtures/urls.json';

describe.each( fixtures )( '$name', ( fixture ) => {
	test( 'matches the shared URL admissibility corpus', () => {
		const parsed = parseResourceUrl( fixture.url );
		expect( parsed.valid ).toBe( fixture.valid );
		if ( fixture.valid ) {
			expect( parsed.hostname ).toBeTruthy();
			expect( parsed.pathname ).not.toMatch( /[?#]/ );
			expect( new URL( parsed.normalizedUrl ).hostname ).toBe(
				parsed.hostname
			);
		} else {
			expect( parsed.reason ).toEqual( expect.any( String ) );
			expect( parsed ).not.toHaveProperty( 'normalizedUrl' );
		}
	} );

	test( 'derives a patch without changing the original row', () => {
		const item = Object.freeze( {
			text: 'Testo manuale',
			source: 'Fonte manuale',
			url: fixture.url,
			saveToLibrary: true,
		} );
		const before = { ...item };
		const result = prefillFromUrl( item.url, item.text );
		expect( result.ok ).toBe( fixture.valid );
		let patch = {};
		if ( result.ok ) {
			patch = { text: result.text, source: result.source };
			expect( result.source ).toBe( fixture.source );
			expect( result.text ).toBe(
				fixture.warning ? item.text : fixture.text
			);
			if ( fixture.warning ) {
				expect( result.warning ).toEqual( expect.any( String ) );
			} else {
				expect( result.warning ).toBeUndefined();
			}
		} else {
			expect( result.error ).toEqual( expect.any( String ) );
			expect( result ).not.toHaveProperty( 'text' );
			expect( result ).not.toHaveProperty( 'source' );
		}
		expect( result ).not.toHaveProperty( 'url' );
		expect( item ).toEqual( before );
		expect( { ...item, ...patch } ).toEqual( {
			...before,
			text: result.ok ? result.text : before.text,
			source: result.ok ? result.source : before.source,
		} );
	} );
} );

test.each( [
	null,
	undefined,
	42,
	true,
	{},
	[],
	{ toString: () => 'https://example.com' },
] )( 'rejects non-string URL input %p without coercing it', ( value ) => {
	expect( parseResourceUrl( value ).valid ).toBe( false );
	expect( prefillFromUrl( value, 'Conservato' ).ok ).toBe( false );
} );

test( 'exposes parsed components without credentials, port, search or fragment in the hostname/path', () => {
	expect(
		parseResourceUrl( ' https://user:pass@www.example.com:8443/a?b=c#d ' )
	).toEqual( {
		valid: true,
		normalizedUrl: 'https://user:pass@www.example.com:8443/a?b=c#d',
		hostname: 'www.example.com',
		pathname: '/a',
	} );
} );

test( 'precompiles entirely offline without fetch or XMLHttpRequest', () => {
	const originalFetch = global.fetch;
	const originalXHR = global.XMLHttpRequest;
	const denyNetwork = jest.fn( () => {
		throw new Error( 'Network is unavailable' );
	} );
	global.fetch = denyNetwork;
	global.XMLHttpRequest = denyNetwork;
	try {
		for ( const fixture of fixtures ) {
			expect( prefillFromUrl( fixture.url, 'Conservato' ).ok ).toBe(
				fixture.valid
			);
		}
		expect( denyNetwork ).not.toHaveBeenCalled();
	} finally {
		if ( originalFetch === undefined ) {
			delete global.fetch;
		} else {
			global.fetch = originalFetch;
		}
		global.XMLHttpRequest = originalXHR;
	}
} );

describe( 'validateItem', () => {
	const complete = {
		text: ' Testo ',
		url: ' https://example.com/test ',
		source: ' Fonte ',
		saveToLibrary: true,
	};

	test( 'accepts complete fields without trimming or mutating stored values', () => {
		const item = Object.freeze( { ...complete } );
		expect( validateItem( item ) ).toEqual( {
			valid: true,
			fieldErrors: {},
		} );
		expect( item ).toEqual( complete );
	} );

	test.each( fixtures )(
		'validates the URL of $name consistently',
		( fixture ) => {
			const result = validateItem( { ...complete, url: fixture.url } );
			expect( result.valid ).toBe( fixture.valid );
			expect( Object.keys( result.fieldErrors ) ).toEqual(
				fixture.valid ? [] : [ 'url' ]
			);
		}
	);

	test.each( [ null, undefined, false, 1, 'corrupted', [], {} ] )(
		'handles malformed rows %p with field errors',
		( value ) => {
			expect( validateItem( value ) ).toEqual( {
				valid: false,
				fieldErrors: {
					text: expect.any( String ),
					url: expect.any( String ),
					source: expect.any( String ),
				},
			} );
		}
	);

	test.each( [ 'text', 'source' ] )(
		'identifies only the incomplete %s field',
		( field ) => {
			for ( const value of [ '', ' \t\n', null, 123, {} ] ) {
				const result = validateItem( {
					...complete,
					[ field ]: value,
				} );
				expect( result.valid ).toBe( false );
				expect( Object.keys( result.fieldErrors ) ).toEqual( [
					field,
				] );
			}
		}
	);

	test( 'keeps literal markup as data, not HTML', () => {
		expect(
			validateItem( {
				...complete,
				text: '<script>text</script>',
				source: '<b>source</b>',
			} ).valid
		).toBe( true );
	} );
} );
