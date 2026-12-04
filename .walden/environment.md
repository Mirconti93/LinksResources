# Environment Probes

- node: ["node", "--version"]
- npm: ["npm", "--version"]
- wp-env: ["node", "-p", "require('./node_modules/@wordpress/env/package.json').version"]
