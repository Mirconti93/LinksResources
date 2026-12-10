import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from '@wordpress/element';
import { speak } from '@wordpress/a11y';
import Edit from '../../src/edit';
import { createEmptyItem } from '../../src/model';

// Only the surrounding editor slot is substituted; all controls are real.
jest.mock( '@wordpress/block-editor', () => ( {
	useBlockProps: ( props ) => props,
	InspectorControls: ( { children } ) => children,
} ) );
jest.mock( '@wordpress/a11y', () => ( { speak: jest.fn() } ) );

const row = ( overrides = {} ) => ( { ...createEmptyItem(), ...overrides } );
const initialRow = () =>
	row( {
		text: 'Manuale',
		url: 'https://www.example.com/nuovo-titolo',
		source: 'Fonte manuale',
	} );

function Harness( { initial = {}, changed = () => {} } ) {
	const [ attributes, setAttributes ] = useState( {
		title: '',
		items: [],
		openInNewTab: false,
		...initial,
	} );
	return (
		<Edit
			attributes={ attributes }
			setAttributes={ ( patch ) => {
				changed( patch );
				setAttributes( ( previous ) => ( { ...previous, ...patch } ) );
			} }
		/>
	);
}

beforeEach( () => jest.clearAllMocks() );

test( 'restores stored options and edits incomplete frozen data without mutating it', async () => {
	const user = userEvent.setup();
	const original = Object.freeze( row( { saveToLibrary: true } ) );
	const items = Object.freeze( [ original ] );
	const changed = jest.fn();
	render(
		<Harness
			initial={ { items, openInNewTab: true } }
			changed={ changed }
		/>
	);
	expect(
		screen.getByRole( 'checkbox', {
			name: 'Apri i link in una nuova scheda',
		} ).checked
	).toBe( true );
	expect(
		screen.getByRole( 'checkbox', {
			name: 'Salva nella libreria link — link 1',
		} ).checked
	).toBe( true );
	await user.click(
		screen.getByRole( 'checkbox', {
			name: 'Salva nella libreria link — link 1',
		} )
	);
	await user.keyboard( ' ' );
	expect(
		screen.getByRole( 'checkbox', {
			name: 'Salva nella libreria link — link 1',
		} ).checked
	).toBe( true );
	await user.type(
		screen.getByLabelText( 'Testo — link 1' ),
		'Bozza incompleta'
	);
	expect( changed.mock.calls.at( -1 )[ 0 ].items[ 0 ] ).toEqual(
		row( { text: 'Bozza incompleta', saveToLibrary: true } )
	);
	expect( original ).toEqual( row( { saveToLibrary: true } ) );
	expect( items ).toHaveLength( 1 );
} );

test( 'removing the last row focuses the previous row and clears notices belonging to deleted rows', async () => {
	const user = userEvent.setup();
	render(
		<Harness
			initial={ { items: [ initialRow(), row( { url: 'invalid' } ) ] } }
		/>
	);
	await user.click(
		screen.getByRole( 'button', { name: 'Precompila da URL — link 2' } )
	);
	expect( document.querySelector( '.links-resources-notice' ) ).toBeTruthy();
	screen.getByRole( 'button', { name: 'Rimuovi — link 2' } ).focus();
	await user.keyboard( '{Enter}' );
	expect( document.activeElement ).toBe(
		screen.getByLabelText( 'Testo — link 1' )
	);
	expect( document.querySelector( '.links-resources-notice' ) ).toBeNull();
} );

test( 'adds, edits and removes rows by keyboard with predictable focus and preserved order', async () => {
	const user = userEvent.setup();
	const changed = jest.fn();
	render( <Harness changed={ changed } /> );
	await user.tab();
	expect( document.activeElement ).toBe(
		screen.getByRole( 'button', { name: 'Impostazioni link' } )
	);
	await user.tab();
	expect( document.activeElement ).toBe(
		screen.getByRole( 'checkbox', {
			name: 'Apri i link in una nuova scheda',
		} )
	);
	await user.tab();
	await user.keyboard( 'Risorse' );
	expect( screen.getByLabelText( 'Titolo del blocco' ).value ).toBe(
		'Risorse'
	);
	await user.tab();
	await user.keyboard( '{Enter}' );
	expect( document.activeElement ).toBe(
		screen.getByLabelText( 'Testo — link 1' )
	);
	await user.keyboard( 'Primo' );
	await user.tab();
	await user.keyboard( 'https://example.com/primo' );
	await user.tab();
	await user.keyboard( 'Fonte' );
	await user.click( screen.getByRole( 'button', { name: 'Aggiungi link' } ) );
	expect( document.activeElement ).toBe(
		screen.getByLabelText( 'Testo — link 2' )
	);
	await user.keyboard( 'Secondo' );
	expect( changed.mock.calls.at( -1 )[ 0 ].items ).toEqual( [
		row( {
			text: 'Primo',
			url: 'https://example.com/primo',
			source: 'Fonte',
		} ),
		row( { text: 'Secondo' } ),
	] );
	await user.click(
		screen.getByRole( 'button', { name: 'Rimuovi — link 1' } )
	);
	expect( screen.getByLabelText( 'Testo — link 1' ).value ).toBe( 'Secondo' );
	expect( document.activeElement ).toBe(
		screen.getByLabelText( 'Testo — link 1' )
	);
	await user.click(
		screen.getByRole( 'button', { name: 'Rimuovi — link 1' } )
	);
	expect( document.activeElement ).toBe(
		screen.getByRole( 'button', { name: 'Aggiungi link' } )
	);
} );

test( 'precompiles only on explicit action and accepts subsequent manual edits without resetting the flag', async () => {
	const user = userEvent.setup();
	const changed = jest.fn();
	render(
		<Harness initial={ { items: [ initialRow() ] } } changed={ changed } />
	);
	await user.click(
		screen.getByRole( 'checkbox', {
			name: 'Salva nella libreria link — link 1',
		} )
	);
	await user.click(
		screen.getByRole( 'button', { name: 'Precompila da URL — link 1' } )
	);
	expect( screen.getByLabelText( 'Testo — link 1' ).value ).toBe(
		'Nuovo titolo'
	);
	expect( screen.getByLabelText( 'Fonte — link 1' ).value ).toBe(
		'example.com'
	);
	expect( screen.getByLabelText( 'URL — link 1' ).value ).toBe(
		initialRow().url
	);
	await user.clear( screen.getByLabelText( 'Testo — link 1' ) );
	await user.type( screen.getByLabelText( 'Testo — link 1' ), 'Modificato' );
	await user.clear( screen.getByLabelText( 'Fonte — link 1' ) );
	await user.type( screen.getByLabelText( 'Fonte — link 1' ), 'Altra fonte' );
	await user.clear( screen.getByLabelText( 'URL — link 1' ) );
	await user.type(
		screen.getByLabelText( 'URL — link 1' ),
		'https://other.invalid/percorso'
	);
	expect( screen.getByLabelText( 'Testo — link 1' ).value ).toBe(
		'Modificato'
	);
	expect( screen.getByLabelText( 'Fonte — link 1' ).value ).toBe(
		'Altra fonte'
	);
	expect(
		screen.getByRole( 'checkbox', {
			name: 'Salva nella libreria link — link 1',
		} ).checked
	).toBe( true );
	expect( changed.mock.calls.at( -1 )[ 0 ].items[ 0 ].saveToLibrary ).toBe(
		true
	);
	await user.click(
		screen.getByRole( 'button', { name: 'Precompila da URL — link 1' } )
	);
	expect( screen.getByLabelText( 'Testo — link 1' ).value ).toBe(
		'Percorso'
	);
} );

test.each( [ '', '   ' ] )(
	'hides prefill for empty URL %p and reveals it for non-whitespace input',
	async ( url ) => {
		const user = userEvent.setup();
		render( <Harness initial={ { items: [ row( { url } ) ] } } /> );
		expect(
			screen.queryByRole( 'button', { name: /Precompila/ } )
		).toBeNull();
		await user.type( screen.getByLabelText( 'URL — link 1' ), 'x' );
		expect(
			screen.getByRole( 'button', { name: /Precompila/ } )
		).toBeTruthy();
	}
);

test.each( [
	[ 'javascript:alert(1)', 'Manuale', 'Fonte manuale' ],
	[ 'https://example.com/', 'Manuale', 'example.com' ],
] )(
	'announces errors or warnings for %s without losing existing data',
	async ( url, text, source ) => {
		const user = userEvent.setup();
		render(
			<Harness
				initial={ { items: [ row( { ...initialRow(), url } ) ] } }
			/>
		);
		await user.click(
			screen.getByRole( 'button', { name: /Precompila/ } )
		);
		const message = speak.mock.calls.at( -1 )[ 0 ];
		expect( message ).toBeTruthy();
		expect(
			screen.getByText( message, { selector: '.links-resources-notice' } )
		).toBeTruthy();
		expect( speak ).toHaveBeenLastCalledWith(
			message,
			expect.any( String )
		);
		expect( screen.getByLabelText( 'Testo — link 1' ).value ).toBe( text );
		expect( screen.getByLabelText( 'Fonte — link 1' ).value ).toBe(
			source
		);
		expect( screen.getByLabelText( 'URL — link 1' ).value ).toBe( url );
	}
);

test( 'associates field errors with controls and announces on blur, not on render', async () => {
	const user = userEvent.setup();
	const { rerender } = render( <Harness initial={ { items: [ row() ] } } /> );
	expect( speak ).not.toHaveBeenCalled();
	for ( const name of [ 'Testo', 'URL', 'Fonte' ] ) {
		const field = screen.getByLabelText( `${ name } — link 1` );
		expect( field.getAttribute( 'aria-invalid' ) ).toBe( 'true' );
		expect(
			document.getElementById( field.getAttribute( 'aria-describedby' ) )
				.textContent
		).toBeTruthy();
	}
	await user.click( screen.getByLabelText( 'Testo — link 1' ) );
	await user.tab();
	expect( speak ).toHaveBeenCalledWith(
		'Inserisci il testo del link.',
		'polite'
	);
	const count = speak.mock.calls.length;
	rerender( <Harness initial={ { items: [ row() ] } } /> );
	expect( speak ).toHaveBeenCalledTimes( count );
} );

test( 'isolates rows and instances, preserves the toggle and performs no export request on flag changes', async () => {
	const user = userEvent.setup();
	const firstChanged = jest.fn();
	const secondChanged = jest.fn();
	const originalFetch = global.fetch;
	global.fetch = jest.fn( () => {
		throw new Error( 'No network allowed' );
	} );
	try {
		render(
			<>
				<section aria-label="Prima">
					<Harness
						initial={ {
							items: [ initialRow(), row( { text: 'Secondo' } ) ],
						} }
						changed={ firstChanged }
					/>
				</section>
				<section aria-label="Seconda">
					<Harness
						initial={ { items: [ initialRow() ] } }
						changed={ secondChanged }
					/>
				</section>
			</>
		);
		const first = within( screen.getByRole( 'region', { name: 'Prima' } ) );
		const second = within(
			screen.getByRole( 'region', { name: 'Seconda' } )
		);
		await user.click(
			first.getByRole( 'checkbox', {
				name: 'Apri i link in una nuova scheda',
			} )
		);
		await user.click(
			first.getByRole( 'checkbox', {
				name: 'Salva nella libreria link — link 1',
			} )
		);
		expect(
			first.getByRole( 'checkbox', {
				name: /Salva nella libreria link — link 1/,
			} ).checked
		).toBe( true );
		await user.click(
			first.getByRole( 'checkbox', {
				name: 'Salva nella libreria link — link 1',
			} )
		);
		expect(
			first.getByRole( 'checkbox', {
				name: /Salva nella libreria link — link 1/,
			} ).checked
		).toBe( false );
		await user.type(
			first.getByLabelText( 'Titolo del blocco' ),
			'Primo blocco'
		);
		await user.type( first.getByLabelText( 'Testo — link 1' ), '!' );
		expect( first.getByLabelText( 'Testo — link 2' ).value ).toBe(
			'Secondo'
		);
		expect( second.getByLabelText( 'Testo — link 1' ).value ).toBe(
			'Manuale'
		);
		expect( second.getByLabelText( 'Titolo del blocco' ).value ).toBe( '' );
		expect(
			second.getByRole( 'checkbox', {
				name: 'Apri i link in una nuova scheda',
			} ).checked
		).toBe( false );
		expect(
			first.getByRole( 'checkbox', {
				name: 'Apri i link in una nuova scheda',
			} ).checked
		).toBe( true );
		expect( secondChanged ).not.toHaveBeenCalled();
		expect( global.fetch ).not.toHaveBeenCalled();
	} finally {
		if ( originalFetch === undefined ) {
			delete global.fetch;
		} else {
			global.fetch = originalFetch;
		}
	}
} );
