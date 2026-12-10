module.exports = {
	...require( '@wordpress/scripts/config/jest-unit.config' ),
	testMatch: [ '<rootDir>/tests/unit/**/*.test.js' ],
	transform: { '^.+\\.[jt]sx?$|^.+\\.mjs$': 'babel-jest' },
	transformIgnorePatterns: [ '/node_modules/(?!(uuid|marked|@wordpress/theme|@wordpress/ui)/)' ],
	cache: false,
	passWithNoTests: false,
};
