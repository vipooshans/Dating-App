#!/usr/bin/env node
/**
 * Launches Vitest with a normalised working directory.
 *
 * On Windows, a terminal opened at `e:\...` (lowercase drive letter — VS Code does this)
 * makes Vitest load two module copies and every suite fails with
 * "Cannot read properties of undefined (reading 'config')". Starting Vitest from an
 * uppercase-drive cwd avoids it. On macOS/Linux this is a no-op passthrough.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase());
const require = createRequire(`${cwd}/package.json`);
const vitestBin = require.resolve('vitest/package.json').replace(/package.json$/, 'vitest.mjs');

const result = spawnSync(process.execPath, [vitestBin, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
