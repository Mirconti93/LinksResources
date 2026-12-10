import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { speak } from '@wordpress/a11y';
import Edit from '../../src/edit';

jest.mock( '@wordpress/block-editor', () => ( {
	useBlockProps: ( props ) => props,
	InspectorControls: ( { children } ) => children,
} ) );
jest.mock( '@wordpress/api-fetch', () => jest.fn() );
jest.mock( '@wordpress/a11y', () => ( { speak: jest.fn() } ) );

const resource = Object.freeze( {
	id: 8,
	text: 'Risorsa',
	url: 'https://example.com/articolo',
	source: 'Fonte',
	saveToLibrary: true,
} );
const response = ( items = [ resource ], totalPages = 1 ) => ( {
	items,
	totalPages,
	total: items.length,
	perPage: 20,
	page: 1,
} );

function Harness( { changed = () => {} } ) {
	const [ attributes, setAttributes ] = useState( {
		title: 'Risorse',
		openInNewTab: true,
		items: [
			{ text: 'Esistente', url: '', source: '', saveToLibrary: true },
		],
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

beforeEach( () => {
	jest.clearAllMocks();
	apiFetch.mockReset();
} );

async function open( user ) {
	const trigger = screen.getByRole( 'button', {
		name: 'Aggiungi dalla libreria',
	} );
	await user.click( trigger );
	await screen.findByRole( 'dialog', { name: 'Libreria link' } );
	return trigger;
}

test( 'opens a real modal with keyboard focus and inserts only independent fields with export disabled', async () => {
	const user = userEvent.setup();
	const changed = jest.fn();
	apiFetch.mockResolvedValue( response() );
	render( <Harness changed={ changed } /> );
	const trigger = screen.getByRole( 'button', {
		name: 'Aggiungi dalla libreria',
	} );
	trigger.focus();
	await user.keyboard( '{Enter}' );
	await waitFor( () =>
		expect( document.activeElement ).toBe(
			screen.getByLabelText( 'Cerca nella libreria link' )
		)
	);
	const select = await screen.findByRole( 'button', {
		name: 'Inserisci Risorsa (Fonte), URL https://example.com/articolo',
	} );
	select.focus();
	await user.keyboard( '{Enter}' );
	expect( screen.queryByRole( 'dialog' ) ).toBeNull();
	await waitFor( () => expect( document.activeElement ).toBe( trigger ) );
	expect( changed.mock.calls.at( -1 )[ 0 ] ).toEqual( {
		items: [
			{ text: 'Esistente', url: '', source: '', saveToLibrary: true },
			{
				text: resource.text,
				url: resource.url,
				source: resource.source,
				saveToLibrary: false,
			},
		],
	} );
	expect(
		screen.getByRole( 'checkbox', {
			name: 'Apri i link in una nuova scheda',
		} ).checked
	).toBe( true );
	await user.type( screen.getByLabelText( 'Testo — link 2' ), ' modificata' );
	expect( resource.text ).toBe( 'Risorsa' );
	expect( screen.getByLabelText( 'Testo — link 1' ).value ).toBe(
		'Esistente'
	);
	expect( speak ).toHaveBeenCalledWith(
		'Risorsa aggiunta al blocco.',
		'polite'
	);
} );

test( 'paginates, debounces search and resets to page one when the term changes', async () => {
	const user = userEvent.setup();
	apiFetch.mockImplementation( ( { path } ) =>
		Promise.resolve(
			response(
				[
					{
						...resource,
						text: path.includes( 'page=2' )
							? 'Seconda pagina'
							: 'Prima pagina',
					},
				],
				2
			)
		)
	);
	render( <Harness /> );
	await open( user );
	await screen.findByText( 'Prima pagina' );
	expect(
		screen.getByRole( 'button', { name: 'Precedente' } ).disabled
	).toBe( true );
	await user.click( screen.getByRole( 'button', { name: 'Successiva' } ) );
	await screen.findByText( 'Seconda pagina' );
	expect( apiFetch.mock.calls.at( -1 )[ 0 ].path ).toContain( 'page=2' );
	expect(
		screen.getByRole( 'button', { name: 'Successiva' } ).disabled
	).toBe( true );
	await user.type(
		screen.getByLabelText( 'Cerca nella libreria link' ),
		'caffè & fonte'
	);
	await screen.findByText( 'Prima pagina' );
	expect( apiFetch ).toHaveBeenCalledTimes( 3 );
	expect( apiFetch.mock.calls.at( -1 )[ 0 ] ).toEqual( {
		path: '/links-resources/v1/links?search=caff%C3%A8%20%26%20fonte&page=1',
	} );
} );

test( 'reports failure and empty results accessibly, retries and never changes local rows', async () => {
	const user = userEvent.setup();
	const changed = jest.fn();
	apiFetch
		.mockRejectedValueOnce( new Error( 'Secret SQL detail' ) )
		.mockResolvedValueOnce( response( [], 0 ) );
	render( <Harness changed={ changed } /> );
	const trigger = await open( user );
	await screen.findByText( 'Impossibile leggere la libreria. Riprova.' );
	expect( screen.queryByText( 'Secret SQL detail' ) ).toBeNull();
	expect( speak ).toHaveBeenCalledWith(
		'Impossibile leggere la libreria. Riprova.',
		'assertive'
	);
	screen.getByRole( 'button', { name: 'Riprova' } ).focus();
	await user.keyboard( '{Enter}' );
	await screen.findByText( 'Nessun risultato nella libreria.' );
	expect( speak ).toHaveBeenLastCalledWith(
		'Nessun risultato nella libreria.',
		'polite'
	);
	await user.keyboard( '{Escape}' );
	await waitFor( () => expect( document.activeElement ).toBe( trigger ) );
	expect( changed ).not.toHaveBeenCalled();
	expect( screen.getByLabelText( 'Testo — link 1' ).value ).toBe(
		'Esistente'
	);
} );

test( 'ignores stale responses and their announcements', async () => {
	const user = userEvent.setup();
	let resolveOld;
	apiFetch
		.mockImplementationOnce(
			() =>
				new Promise( ( resolve ) => {
					resolveOld = resolve;
				} )
		)
		.mockResolvedValueOnce(
			response( [ { ...resource, text: 'Recente' } ] )
		);
	render( <Harness /> );
	await open( user );
	await waitFor( () => expect( apiFetch ).toHaveBeenCalledTimes( 1 ) );
	await user.type(
		screen.getByLabelText( 'Cerca nella libreria link' ),
		'recente'
	);
	await screen.findByText( 'Recente' );
	const announcements = speak.mock.calls.length;
	await act( async () => {
		resolveOld( response( [ { ...resource, text: 'Obsoleta' } ] ) );
	} );
	expect( screen.queryByText( 'Obsoleta' ) ).toBeNull();
	expect( screen.getByText( 'Recente' ) ).toBeTruthy();
	expect( speak ).toHaveBeenCalledTimes( announcements );
} );

test( 'closing ignores pending errors and reopening resets the query', async () => {
	const user = userEvent.setup();
	let rejectOld;
	apiFetch
		.mockImplementationOnce(
			() =>
				new Promise( ( resolve, reject ) => {
					rejectOld = reject;
				} )
		)
		.mockResolvedValueOnce( response() );
	render( <Harness /> );
	await open( user );
	await waitFor( () => expect( apiFetch ).toHaveBeenCalledTimes( 1 ) );
	await user.type(
		screen.getByLabelText( 'Cerca nella libreria link' ),
		'da dimenticare'
	);
	await user.keyboard( '{Escape}' );
	await act( async () => {
		rejectOld( new Error( 'late' ) );
	} );
	expect( speak ).not.toHaveBeenCalled();
	await open( user );
	expect( screen.getByLabelText( 'Cerca nella libreria link' ).value ).toBe(
		''
	);
	await screen.findByText( 'Risorsa' );
} );

test( 'renders hostile values as text, not markup or remote links', async () => {
	const user = userEvent.setup();
	const text = '<img src=x onerror=alert(1)>';
	apiFetch.mockResolvedValue(
		response( [ { ...resource, text, source: '<script>evil</script>' } ] )
	);
	render( <Harness /> );
	await open( user );
	await screen.findByText( text );
	const dialog = screen.getByRole( 'dialog' );
	expect( dialog.querySelector( 'img, script, a[href]' ) ).toBeNull();
	expect(
		within( dialog ).getByText( '<script>evil</script>' )
	).toBeTruthy();
} );
