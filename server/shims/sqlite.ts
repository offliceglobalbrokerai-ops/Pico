import { createRequire } from 'node:module';

// Vitest's bundled Vite does not recognize `node:sqlite` as a builtin
// (it is missing from builtinModules on some Node versions), so tests
// alias this shim which loads it through Node's native resolver.
const require = createRequire(import.meta.url);
const sqlite = require('node:sqlite') as typeof import('node:sqlite');

export const DatabaseSync = sqlite.DatabaseSync;
