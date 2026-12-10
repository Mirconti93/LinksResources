module.exports = ( api ) => ( {
	presets: [ '@wordpress/babel-preset-default' ],
	// WordPress 6.3 exposes wp.element, but not the newer react-jsx-runtime handle.
	plugins: api.env( 'test' ) ? [] : [ [ '@babel/plugin-transform-react-jsx', {
		runtime: 'classic',
		pragma: 'wp.element.createElement',
		pragmaFrag: 'wp.element.Fragment',
	} ] ],
} );
