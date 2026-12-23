// Publish the built game to the gh-pages branch of `origin`. Run with: npm run deploy
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..'), dist = resolve(root, 'dist');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const remote = git(root, 'remote', 'get-url', 'origin');
const who = (k) => git(root, 'config', k);

writeFileSync(resolve(dist, '.nojekyll'), '');
rmSync(resolve(dist, '.git'), { recursive: true, force: true });
git(dist, 'init', '-q', '-b', 'gh-pages');
git(dist, 'add', '-A');
git(dist, '-c', `user.name=${who('user.name')}`, '-c', `user.email=${who('user.email')}`, 'commit', '-q', '-m', 'Publish the game');
// The branch only ever holds build output, so replacing it is safe.
git(dist, 'push', '-q', '--force', remote, 'gh-pages');
rmSync(resolve(dist, '.git'), { recursive: true, force: true });
console.log('Published to gh-pages on', remote);
