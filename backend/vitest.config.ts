import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

/**
 * On Windows, a working directory with a lowercase drive letter (e.g. `e:\` from VS Code)
 * makes Vitest load two copies of itself 