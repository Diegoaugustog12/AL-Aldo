// Junta tudo em um arquivo só, em modo teste, para mostrar o app sem instalar.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ stdin: { contents: "import './ferramentas/exemplo.js'; import './app/telas.js';", resolveDir: process.cwd() }, bundle: true, format: 'esm', write: false, minify: false, charset: 'utf8', target: 'es2022',
  plugins: [{ name: 'teste', setup(b) { b.onLoad({ filter: /config\.js$/ }, () => ({ contents: "export const CONFIG = { url: '', chave: '' };" })); } }] });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync('livia/index.html', 'utf8').replace(' data-raiz="../"', ' data-previa="sim"').replace(/<link rel="(manifest|icon|apple-touch-icon)".*\n/g, '')
  .replace(/<title>.*<\/title>/, '<title>App do sítio</title>\n<meta name="claude:search" content="Prévia de aplicativo de celular para uma lojinha de sítio: vender em poucos toques, controlar fiado, estoque, despesas e lucro. Botões grandes, verde e amarelo, com dados de exemplo. Também chamado de PDV, caixa ou caderno de fiado.">')
  .replace(/<link rel="stylesheet".*>/, () => `<style>${readFileSync('app/estilo.css', 'utf8')}</style>`)
  .replace(/<script type="module".*<\/script>/, () => `<script type="module">${js}</script>`);
writeFileSync(process.argv[2], html);
