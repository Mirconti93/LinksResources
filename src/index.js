import { registerBlockType } from '@wordpress/blocks';
import metadata from './block.json';
import Edit from './edit';
import './style.scss';
import { installSaveIntegration } from './save-integration';

installSaveIntegration();

export const settings = { edit: Edit, save: () => null };
registerBlockType( metadata.name, { ...metadata, ...settings } );
