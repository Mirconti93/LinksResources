import { InspectorControls, useBlockProps } from '@wordpress/block-editor';
import {
	Button,
	CheckboxControl,
	PanelBody,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { speak } from '@wordpress/a11y';
import { useId, useLayoutEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { createEmptyItem } from './model';
import { prefillFromUrl, validateItem } from './url';
import LibraryPicker from './library-picker';

// Invalid stored fields are displayed safely without rewriting the document.
const stringValue = ( value ) => ( typeof value === 'string' ? value : '' );
const EMPTY_ITEMS = [];

export default function Edit( { attributes = {}, setAttributes = () => {} } ) {
	const { title = '', openInNewTab = false } = attributes;
	const items = Array.isArray( attributes.items )
		? attributes.items
		: EMPTY_ITEMS;
	const [ notices, setNotices ] = useState( {} );
	const [ libraryOpen, setLibraryOpen ] = useState( false );
	const root = useRef();
	const addButton = useRef();
	const libraryButton = useRef();
	const wasLibraryOpen = useRef( false );
	useLayoutEffect( () => {
		if ( ! libraryOpen && wasLibraryOpen.current ) {
			libraryButton.current?.focus();
		}
		wasLibraryOpen.current = libraryOpen;
	}, [ libraryOpen ] );
	const pendingFocus = useRef( null );
	const id = useId();

	useLayoutEffect( () => {
		if ( pendingFocus.current !== null ) {
			const target = root.current?.querySelector(
				`[data-row="${ pendingFocus.current }"] input`
			);
			( target || addButton.current )?.focus();
			pendingFocus.current = null;
		}
	}, [ items ] );

	const updateItem = ( index, patch ) => {
		setAttributes( {
			items: items.map( ( item, position ) =>
				position === index ? { ...item, ...patch } : item
			),
		} );
		setNotices( ( previous ) => ( { ...previous, [ index ]: '' } ) );
	};
	const addItem = () => {
		pendingFocus.current = items.length;
		setAttributes( { items: [ ...items, createEmptyItem() ] } );
	};
	const removeItem = ( index ) => {
		pendingFocus.current = Math.min( index, items.length - 2 );
		setNotices( {} );
		setAttributes( {
			items: items.filter( ( item, position ) => position !== index ),
		} );
	};
	const prefill = ( index, item ) => {
		const result = prefillFromUrl( item.url, stringValue( item.text ) );
		if ( result.ok ) {
			updateItem( index, { text: result.text, source: result.source } );
		}
		const message =
			result.error ||
			result.warning ||
			__( 'Testo e fonte precompilati.', 'links-resources' );
		setNotices( ( previous ) => ( { ...previous, [ index ]: message } ) );
		speak( message, result.ok ? 'polite' : 'assertive' );
	};

	return (
		<div { ...useBlockProps( { ref: root } ) }>
			<InspectorControls>
				<PanelBody
					title={ __( 'Impostazioni link', 'links-resources' ) }
				>
					<ToggleControl
						label={ __(
							'Apri i link in una nuova scheda',
							'links-resources'
						) }
						checked={ openInNewTab === true }
						onChange={ ( value ) =>
							setAttributes( { openInNewTab: value } )
						}
					/>
				</PanelBody>
			</InspectorControls>
			<TextControl
				label={ __( 'Titolo del blocco', 'links-resources' ) }
				value={ stringValue( title ) }
				onChange={ ( value ) => setAttributes( { title: value } ) }
			/>
			{ items.map( ( storedItem, index ) => {
				const item =
					storedItem && typeof storedItem === 'object'
						? storedItem
						: {};
				const { fieldErrors } = validateItem( item );
				return (
					<fieldset key={ index } data-row={ index }>
						<legend>
							{ sprintf(
								// translators: %d is the row number.
								__( 'Link %d', 'links-resources' ),
								index + 1
							) }
						</legend>
						{ [
							[ 'text', __( 'Testo', 'links-resources' ) ],
							[ 'url', __( 'URL', 'links-resources' ) ],
							[ 'source', __( 'Fonte', 'links-resources' ) ],
						].map( ( [ field, label ] ) => {
							const errorId = `${ id }-${ index }-${ field }-error`;
							return (
								<div key={ field }>
									<TextControl
										label={ sprintf(
											// translators: %1$s is the field label, %2$d is the row number.
											__(
												'%1$s — link %2$d',
												'links-resources'
											),
											label,
											index + 1
										) }
										value={ stringValue( item[ field ] ) }
										onChange={ ( value ) =>
											updateItem( index, {
												[ field ]: value,
											} )
										}
										aria-invalid={ Boolean(
											fieldErrors[ field ]
										) }
										aria-describedby={
											fieldErrors[ field ]
												? errorId
												: undefined
										}
										onBlur={ () => {
											if ( fieldErrors[ field ] ) {
												speak(
													fieldErrors[ field ],
													'polite'
												);
											}
										} }
									/>
									{ fieldErrors[ field ] && (
										<p id={ errorId }>
											{ fieldErrors[ field ] }
										</p>
									) }
								</div>
							);
						} ) }
						<CheckboxControl
							label={ sprintf(
								// translators: %d is the row number.
								__(
									'Salva nella libreria link — link %d',
									'links-resources'
								),
								index + 1
							) }
							help={ __(
								'Le voci selezionate saranno esportate solo dopo un salvataggio esplicito riuscito della pagina, non con l’autosalvataggio.',
								'links-resources'
							) }
							checked={ item.saveToLibrary === true }
							onChange={ ( value ) =>
								updateItem( index, { saveToLibrary: value } )
							}
						/>
						{ stringValue( item.url ).trim() && (
							<Button
								variant="secondary"
								onClick={ () => prefill( index, item ) }
								aria-label={ sprintf(
									// translators: %d is the row number.
									__(
										'Precompila da URL — link %d',
										'links-resources'
									),
									index + 1
								) }
							>
								{ __( 'Precompila da URL', 'links-resources' ) }
							</Button>
						) }
						<Button
							variant="tertiary"
							isDestructive
							onClick={ () => removeItem( index ) }
							aria-label={ sprintf(
								// translators: %d is the row number.
								__( 'Rimuovi — link %d', 'links-resources' ),
								index + 1
							) }
						>
							{ __( 'Rimuovi', 'links-resources' ) }
						</Button>
						{ notices[ index ] && (
							<p className="links-resources-notice">
								{ notices[ index ] }
							</p>
						) }
					</fieldset>
				);
			} ) }
			<Button ref={ addButton } variant="secondary" onClick={ addItem }>
				{ __( 'Aggiungi link', 'links-resources' ) }
			</Button>
			<Button
				ref={ libraryButton }
				variant="secondary"
				onClick={ () => setLibraryOpen( true ) }
			>
				{ __( 'Aggiungi dalla libreria', 'links-resources' ) }
			</Button>
			{ libraryOpen && (
				<LibraryPicker
					onClose={ () => setLibraryOpen( false ) }
					onSelect={ ( item ) => {
						setAttributes( { items: [ ...items, item ] } );
						setLibraryOpen( false );
					} }
				/>
			) }
		</div>
	);
}
