const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativewind } = require('nativewind/metro');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

// Monorepo wiring, so `@backsite/shared` resolves from packages/ rather than
// being duplicated here. Bun symlinks workspace packages into the root
// node_modules; Metro needs the workspace in watchFolders to follow that link,
// and both node_modules roots to resolve dependencies from either place.
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
// `@backsite/shared` ships TypeScript source and points at it through the
// "exports" field, so Metro has to honour package exports to find it.
config.resolver.unstable_enablePackageExports = true;

module.exports = withNativewind(config, { inlineRem: 16 });
