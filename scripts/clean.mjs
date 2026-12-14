import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
for (const relative of ['dist', 'build', 'server.js']) {
  rmSync(resolve(root, relative), { recursive: true, force: true });
}
console.log('EVO_CLEAN_OK dist build server.js');
