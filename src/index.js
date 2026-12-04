import { registerBlockType } from '@wordpress/blocks';
import metadata from './block.json';
import Edit from './edit';
import './style.scss';

export const settings = { edit: Edit, save: () => null };
registerBlockType( metadata.name, { ...metadata, ...settings } );
