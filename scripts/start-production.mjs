import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
if (!existsSync(resolve(root, 'dist/index.html')) && !existsSync(resolve(root, 'build/index.html'))) {
  console.error('PRODUCTION_BUILD_REQUIRED: ejecutá npm run build antes de npm start.');
  process.exit(1);
}
const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: root,
  env: { ...process.env, NODE_ENV: 'production' },
  stdio: 'inherit',
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => { if (child.exitCode === null) child.kill(signal); });
}
child.once('exit', (code, signal) => process.exit(signal ? 1 : code ?? 1));
