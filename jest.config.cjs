module.exports = {
	...require( '@wordpress/scripts/config/jest-unit.config' ),
	testMatch: [ '<rootDir>/tests/unit/**/*.test.js' ],
	transformIgnorePatterns: [ '/node_modules/(?!(uuid|marked)/)' ],
	cache: false,
	passWithNoTests: false,
};
