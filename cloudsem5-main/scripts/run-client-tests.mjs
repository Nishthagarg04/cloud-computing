import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve('.test-build');
const tests = readdirSync(root, { recursive: true }).filter(name => name.endsWith('.test.js')).map(name => resolve(root, name));
if (!tests.length) throw Error('No compiled client tests found');
const result = spawnSync(process.execPath, ['--test', ...tests], { stdio: 'inherit' });
process.exit(result.status ?? 1);
