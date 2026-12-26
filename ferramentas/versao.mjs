// Carimba o sw.js com o resumo dos arquivos, para os celulares notarem a versão nova.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const sw = readFileSync('sw.js', 'utf8');
const lista = eval(sw.match(/const ARQUIVOS = (\[[\s\S]*?\]);/)[1]);
const h = createHash('sha256').update(sw.replace(/const VERSAO = .*/, ''));
for (const a of lista) h.update(readFileSync(a === './' ? 'index.html' : a.endsWith('/') ? `${a}index.html` : a));
const versao = h.digest('hex').slice(0, 12);
if (process.argv[2] === '--conferir') {
  if (!sw.includes(`'${versao}'`)) { console.error('Rode: npm run versao'); process.exit(1); }
} else { writeFileSync('sw.js', sw.replace(/const VERSAO = .*/, `const VERSAO = '${versao}';`)); console.log(versao); }
