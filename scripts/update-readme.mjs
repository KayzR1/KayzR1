// Rewrites the project list in README.md from projects.json on the website repo.
// Only the text between the two markers changes. Run: node scripts/update-readme.mjs
import fs from 'node:fs';

const SRC = process.env.PROJECTS_URL || 'https://raw.githubusercontent.com/KayzR1/website/main/projects.json';
const START = '<!-- projects:start -->', END = '<!-- projects:end -->';

const res = await fetch(SRC);
if (!res.ok) throw new Error(`Could not fetch projects.json (${res.status})`);
const data = JSON.parse(await res.text());
if (!Array.isArray(data.projects) || !data.projects.length) throw new Error('projects.json has no projects; leaving README alone');

// README order first (as listed), then anything newer in site order
const rank = (p) => { const i = (data.readme_order || []).indexOf(p.slug); return i < 0 ? Infinity : i; };
const ordered = data.projects.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p);

const line = (p) => `- **[${p.name}](${p.url})**${p.live ? ` ([live demo](${p.live}))` : ''}: ${p.readme}`;
const list = ordered.map(line).join('\n');

const readme = fs.readFileSync('README.md', 'utf8');
let next;
if (readme.includes(START) && readme.includes(END)) {
  next = readme.replace(new RegExp(`${START}[\\s\\S]*?${END}`), `${START}\n${list}\n${END}`);
} else {
  // first run: wrap the existing list (the "- **[" lines) in markers
  const m = readme.match(/(^- \*\*\[.*\n?)+/m);
  if (!m) throw new Error('Could not find the project list in README.md');
  next = readme.replace(m[0], `${START}\n${list}\n${END}\n`);
}
if (next !== readme) { fs.writeFileSync('README.md', next); console.log('README updated.'); } else console.log('README already up to date.');
