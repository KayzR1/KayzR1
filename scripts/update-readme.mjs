// Rewrites the project list in README.md from projects.json on the website repo.
// Only the text between the two markers changes. Run: node scripts/update-readme.mjs
import fs from 'node:fs';

const SRC = process.env.PROJECTS_URL || 'https://raw.githubusercontent.com/KayzR1/website/main/projects.json';
const START = '<!-- projects:start -->', END = '<!-- projects:end -->';

const res = await fetch(SRC);
if (!res.ok) throw new Error(`Could not fetch projects.json (${res.status})`);
const data = JSON.parse(await res.text());
if (!Array.isArray(data.projects) || !data.projects.length) throw new Error('projects.json has no projects; leaving README alone');
const shown = data.projects.filter((p) => !p.hidden); // hidden in /admin: still in projects.json, not in the README
if (!shown.length) throw new Error('Every project is hidden; leaving README alone');

const line = (p) => `- **[${p.name}](${p.url})**${p.live ? ` ([live demo](${p.live}))` : ''}: ${p.readme}`;
const list = shown.map(line).join('\n'); // same order as the website

const readme = fs.readFileSync('README.md', 'utf8');
if (!readme.includes(START) || !readme.includes(END)) throw new Error(`README.md is missing the ${START} and ${END} markers; leaving it alone`);
const next = readme.replace(new RegExp(`${START}[\\s\\S]*?${END}`), `${START}\n${list}\n${END}`);
if (next !== readme) { fs.writeFileSync('README.md', next); console.log('README updated.'); } else console.log('README already up to date.');
