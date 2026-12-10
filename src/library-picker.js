import apiFetch from '@wordpress/api-fetch';
import { Button, Modal, TextControl } from '@wordpress/components';
import { speak } from '@wordpress/a11y';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

// Mount inside the Modal portal so focus runs after its content exists.
function SearchField( { inputRef, value, onChange } ) {
	useEffect( () => {
		inputRef.current?.focus();
	}, [ inputRef ] );
	return (
		<TextControl
			ref={ inputRef }
			label={ __( 'Cerca nella libreria link', 'links-resources' ) }
			value={ value }
			onChange={ onChange }
		/>
	);
}

export default function LibraryPicker( { onSelect, onClose } ) {
	const [ query, setQuery ] = useState( { search: '', page: 1 } );
	const [ retry, setRetry ] = useState( 0 );
	const [ result, setResult ] = useState( null );
	const [ loading, setLoading ] = useState( true );
	const [ error, setError ] = useState( '' );
	const searchInput = useRef();

	useEffect( () => {
		let active = true;
		setLoading( true );
		setResult( null );
		setError( '' );
		const timer = setTimeout( async () => {
			try {
				const data = await apiFetch( {
					path: `/links-resources/v1/links?search=${ encodeURIComponent(
						query.search
					) }&page=${ query.page }`,
				} );
				if ( ! active ) {
					return;
				}
				if (
					! data ||
					! Array.isArray( data.items ) ||
					data.items.length > 20 ||
					! Number.isInteger( data.totalPages ) ||
					data.totalPages < 0 ||
					data.items.some(
						( item ) =>
							! item ||
							! [ 'text', 'url', 'source' ].every(
								( field ) => typeof item[ field ] === 'string'
							)
					)
				) {
					throw new Error( 'Invalid library response' );
				}
				setResult( data );
				speak(
					data.items.length
						? __(
								'Risultati della libreria aggiornati.',
								'links-resources'
						  )
						: __(
								'Nessun risultato nella libreria.',
								'links-resources'
						  ),
					'polite'
				);
			} catch {
				if ( ! active ) {
					return;
				}
				const message = __(
					'Impossibile leggere la libreria. Riprova.',
					'links-resources'
				);
				setError( message );
				speak( message, 'assertive' );
			} finally {
				if ( active ) {
					setLoading( false );
				}
			}
		}, 250 );
		return () => {
			active = false;
			clearTimeout( timer );
		};
	}, [ query, retry ] );

	return (
		<Modal
			title={ __( 'Libreria link', 'links-resources' ) }
			onRequestClose={ onClose }
			focusOnMount={ false }
		>
			<SearchField
				inputRef={ searchInput }
				value={ query.search }
				onChange={ ( search ) => setQuery( { search, page: 1 } ) }
			/>
			<div aria-busy={ loading }>
				{ loading && (
					<p>
						{ __(
							'Caricamento della libreria…',
							'links-resources'
						) }
					</p>
				) }
				{ error && (
					<>
						<p>{ error }</p>
						<Button
							variant="secondary"
							onClick={ () => {
								searchInput.current?.focus();
								setRetry( ( value ) => value + 1 );
							} }
						>
							{ __( 'Riprova', 'links-resources' ) }
						</Button>
					</>
				) }
				{ result && (
					<>
						{ ! result.items.length ? (
							<p>
								{ __(
									'Nessun risultato nella libreria.',
									'links-resources'
								) }
							</p>
						) : (
							<table>
								<caption>
									{ __(
										'Risultati della libreria',
										'links-resources'
									) }
								</caption>
								<thead>
									<tr>
										<th scope="col">
											{ __( 'Testo', 'links-resources' ) }
										</th>
										<th scope="col">
											{ __( 'URL', 'links-resources' ) }
										</th>
										<th scope="col">
											{ __( 'Fonte', 'links-resources' ) }
										</th>
										<th scope="col">
											{ __(
												'Azione',
												'links-resources'
											) }
										</th>
									</tr>
								</thead>
								<tbody>
									{ result.items.map( ( item, index ) => (
										<tr key={ item.id ?? index }>
											<td>{ item.text }</td>
											<td>{ item.url }</td>
											<td>{ item.source }</td>
											<td>
												<Button
													variant="secondary"
													aria-label={ sprintf(
														// translators: %1$s is the resource text, %2$s its source, %3$s its URL.
														__(
															'Inserisci %1$s (%2$s), URL %3$s',
															'links-resources'
														),
														item.text,
														item.source,
														item.url
													) }
													onClick={ () => {
														onSelect( {
															text: item.text,
															url: item.url,
															source: item.source,
															saveToLibrary: false,
														} );
														speak(
															__(
																'Risorsa aggiunta al blocco.',
																'links-resources'
															),
															'polite'
														);
													} }
												>
													{ __(
														'Inserisci',
														'links-resources'
													) }
												</Button>
											</td>
										</tr>
									) ) }
								</tbody>
							</table>
						) }
						<p>
							{ sprintf(
								// translators: %1$d is the current page, %2$d the total pages.
								__( 'Pagina %1$d di %2$d', 'links-resources' ),
								query.page,
								Math.max( 1, result.totalPages )
							) }
						</p>
						<Button
							variant="secondary"
							disabled={ query.page <= 1 }
							onClick={ () => {
								searchInput.current?.focus();
								setQuery( { ...query, page: query.page - 1 } );
							} }
						>
							{ __( 'Precedente', 'links-resources' ) }
						</Button>
						<Button
							variant="secondary"
							disabled={ query.page >= result.totalPages }
							onClick={ () => {
								searchInput.current?.focus();
								setQuery( { ...query, page: query.page + 1 } );
							} }
						>
							{ __( 'Successiva', 'links-resources' ) }
						</Button>
					</>
				) }
			</div>
		</Modal>
	);
}
