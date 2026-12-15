/** Cross-platform Vite build + legacy build/ mirror (no POSIX shell commands). */
import { cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { build } from 'vite';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = resolve(root, 'dist');
const legacyBuild = resolve(root, 'build');

await build({ root });
if (!existsSync(resolve(dist, 'index.html'))) throw new Error('BUILD_INVALID: dist/index.html was not generated');
rmSync(legacyBuild, { recursive: true, force: true });
cpSync(dist, legacyBuild, { recursive: true });
console.log(`EVO_BUILD_OK dist=${resolve(dist, 'index.html')} mirror=${resolve(legacyBuild, 'index.html')}`);
