import { useBlockProps } from '@wordpress/block-editor';
import { __ } from '@wordpress/i18n';

// Scaffold only: the editable list is implemented in task 3.
export default function Edit() {
	return (
		<div { ...useBlockProps() }>
			<p>
				{ __(
					'Links Resources — blocco in sviluppo.',
					'links-resources'
				) }
			</p>
		</div>
	);
}
