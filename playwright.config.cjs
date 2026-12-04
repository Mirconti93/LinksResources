const { defineConfig } = require( '@playwright/test' );
module.exports = defineConfig( {
	testDir: './tests/e2e',
	fullyParallel: false,
	workers: 1,
	retries: 0,
	use: { baseURL: process.env.LINKS_RESOURCES_TEST_URL },
	// No webServer: verification must never start or stop services.
} );
