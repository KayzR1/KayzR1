// Run: node --test tests/update-readme.test.mjs   (no network: a local server stands in for the website repo)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'update-readme.mjs');
const data = { projects: [{ slug: 'a', name: 'A', url: 'https://x/a', readme: 'First.' }, { slug: 'b', name: 'B', url: 'https://x/b', live: 'https://x/live', readme: 'Second.' }, { slug: 'h', name: 'H', url: 'https://x/h', readme: 'Hidden.', hidden: true }, { slug: 'n', name: 'N', url: 'https://x/n', readme: 'Newly added.', new: true }] };
let server, url, seen = null;
before(async () => { server = http.createServer((q, r) => { seen = q.headers; r.end(JSON.stringify(data)); }); await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); url = `http://127.0.0.1:${server.address().port}/`; });
after(() => server.close());

const run = async (readme, env = {}) => { // async: the local server must keep answering while the script runs
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'readme-'));
  fs.writeFileSync(path.join(dir, 'README.md'), readme);
  const r = await new Promise((done) => execFile(process.execPath, [script], { cwd: dir, env: { ...process.env, PROJECTS_URL: url, ...env } }, (err, stdout, stderr) => done({ status: err ? err.code : 0, stdout, stderr })));
  return { ...r, readme: fs.readFileSync(path.join(dir, 'README.md'), 'utf8') };
};

test('rewrites only the text between the markers, in the website order, without hidden projects', async () => {
  const before_ = 'Intro\n\n**Currently:** x\n\n<!-- projects:start -->\n- old\n<!-- projects:end -->\n\nOutro\n';
  const r = await run(before_);
  assert.equal(r.status, 0);
  assert.equal(r.readme, 'Intro\n\n**Currently:** x\n\n<!-- projects:start -->\n- **[A](https://x/a)**: First.\n- **[B](https://x/b)** ([live demo](https://x/live)): Second.\n- **[N](https://x/n)**: Newly added.\n<!-- projects:end -->\n\nOutro\n');
});

test('stops with an error and leaves the README alone when a marker is missing', async () => {
  for (const readme of ['- **[Old](https://x)**: a project\n', 'a\n<!-- projects:start -->\n- old\n', 'a\n- old\n<!-- projects:end -->\n']) {
    const r = await run(readme);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /missing the .*markers/);
    assert.equal(r.readme, readme);
  }
});

test('reads the newest projects.json from the GitHub API, never the cached raw copy', async () => {
  const code = fs.readFileSync(script, 'utf8');
  assert.match(code, /https:\/\/api\.github\.com\/repos\/KayzR1\/website\/contents\/projects\.json\?ref=main/);
  assert.doesNotMatch(code, /raw\.githubusercontent\.com\/KayzR1/);
  await run('<!-- projects:start -->\n<!-- projects:end -->\n', { GITHUB_TOKEN: 'ghs_test_token' });
  assert.equal(seen.accept, 'application/vnd.github.raw+json'); assert.equal(seen['cache-control'], 'no-cache');
  assert.equal(seen.authorization, 'Bearer ghs_test_token');
  await run('<!-- projects:start -->\n<!-- projects:end -->\n', { GITHUB_TOKEN: '' });
  assert.equal(seen.authorization, undefined); // no token: still works, just a lower rate limit
});
