import {
	createBlock,
	getBlockType,
	unregisterBlockType,
} from '@wordpress/blocks';
import { render, screen } from '@testing-library/react';
import metadata from '../../src/block.json';
import { createEmptyItem } from '../../src/model';

// Only the WordPress editor context is replaced; registration and Edit are real.
jest.mock( '@wordpress/block-editor', () => ( {
	useBlockProps: ( props ) => ( {
		...props,
		className: 'wp-block-links-resources-list',
	} ),
	InspectorControls: ( { children } ) => children,
} ) );
jest.mock( '../../src/style.scss', () => ( {} ) );

beforeAll( () => {
	require( '../../src/index' );
} );
afterAll( () => unregisterBlockType( metadata.name ) );

test( 'registers an insertable dynamic block with a minimal editor', () => {
	const block = getBlockType( metadata.name );
	expect( block.title ).toBe( 'Links Resources' );
	expect( block.supports.html ).toBe( false );
	expect( block.save() ).toBeNull();
	render( <block.edit /> );
	expect(
		screen.getByRole( 'button', { name: 'Aggiungi link' } )
	).toBeTruthy();
	expect( createBlock( metadata.name ).name ).toBe( metadata.name );
} );

test( 'uses independent, serializable defaults for each block instance', () => {
	const first = createBlock( metadata.name );
	const second = createBlock( metadata.name );
	expect( first.attributes ).toEqual( {
		title: '',
		items: [],
		openInNewTab: false,
	} );
	first.attributes = { ...first.attributes, items: [ createEmptyItem() ] };
	expect( second.attributes.items ).toEqual( [] );
	expect( JSON.parse( JSON.stringify( first.attributes ) ) ).toEqual(
		first.attributes
	);
} );

test( 'new rows have an export flag disabled and do not share mutable state', () => {
	const first = createEmptyItem();
	const second = createEmptyItem();
	expect( first ).toEqual( {
		text: '',
		url: '',
		source: '',
		saveToLibrary: false,
	} );
	first.saveToLibrary = true;
	expect( second.saveToLibrary ).toBe( false );
} );

test( 'attributes have no HTML source and expose no frontend script', () => {
	Object.values( metadata.attributes ).forEach( ( attr ) =>
		expect( attr.source ).toBeUndefined()
	);
	expect( metadata.viewScript ).toBeUndefined();
	expect( metadata.apiVersion ).toBe( 3 );
} );
