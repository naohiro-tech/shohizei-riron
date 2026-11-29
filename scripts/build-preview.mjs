// CSS と JS を1つの HTML にまとめたお試し版を dist/preview.html に作る
// 使い方: npm run build:preview
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// import 文を消し、export を外して1つのスクリプトにつなげる（依存の順に並べる）
const strip = (src) =>
  src
    .replace(/^import[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(?=(const|function|let|class))/gm, '');

const js = ['src/core.js', 'src/samples.js', 'src/storage.js', 'src/characters.js', 'src/app.js'].map((p) => strip(read(p))).join('\n');
const css = read('styles.css');
const html = read('index.html');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script[^>]*><\/script>/, '');

const out = `<title>理論ノート</title>
<style>
${css}
</style>
${body}
<script>
(() => {
${js}
})();
</script>
`;

mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/preview.html', import.meta.url), out);
console.log('dist/preview.html を作成しました');
