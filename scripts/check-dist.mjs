// Varre guide/dist: URLs externas carregadas, links internos quebrados e o manifesto.
// uso: node scripts/check-dist.mjs <dist>
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const TOTAL = 10; // G0 a G9
const dist = resolve(process.argv[2] ?? 'guide/dist');
const conteudo = join(dist, '..', 'src', 'content', 'etapas');
const erros = [];

if (!existsSync(join(dist, 'index.html'))) {
  console.error(`check-dist: ${dist}/index.html não existe (rode o build antes)`);
  process.exit(1);
}

const arquivos = readdirSync(dist, { recursive: true })
  .map((f) => join(dist, f))
  .filter((f) => statSync(f).isFile());

const local = (url) => /^(https?:)?\/\/(localhost|127\.0\.0\.1)([:/?#]|$)/.test(url);
const externa = (url) => /^(https?:)?\/\//.test(url) && !local(url);

const decodificar = (s) => s.replaceAll('&amp;', '&').replaceAll('&#38;', '&');

function atributos(tag) {
  const mapa = {};
  for (const [, nome, a, b] of tag.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)) {
    mapa[nome.toLowerCase()] = decodificar(a ?? b ?? '');
  }
  return mapa;
}

function arquivoDe(url, origem) {
  const caminho = decodeURIComponent(url.split(/[?#]/)[0]);
  if (caminho === '') return origem;
  const alvo = caminho.startsWith('/') ? join(dist, caminho) : join(dirname(origem), caminho);
  return caminho.endsWith('/') ? join(alvo, 'index.html') : alvo;
}

function conferirCss(css, nome) {
  for (const [, url] of css.matchAll(/(?:url\(|@import\s+)\s*["']?([^"')\s;]+)/g)) {
    if (externa(url)) erros.push(`${nome}: CSS carrega URL externa ${url}`);
  }
}

function conferirJs(js, nome) {
  for (const [url] of js.matchAll(/https?:\/\/[^\s"'`<>)\\]+/g)) {
    if (externa(url)) erros.push(`${nome}: script cita URL externa ${url}`);
  }
}

const manifestos = new Map();

for (const arquivo of arquivos) {
  const nome = relative(dist, arquivo);
  const texto = readFileSync(arquivo, 'utf8');

  if (arquivo.endsWith('.css')) conferirCss(texto, nome);
  if (arquivo.endsWith('.js')) conferirJs(texto, nome);
  if (!arquivo.endsWith('.html')) continue;

  const manifesto = /<script type="application\/json" id="guia-manifesto">([\s\S]*?)<\/script>/.exec(texto);
  if (manifesto) manifestos.set(arquivo, manifesto[1]);
  else erros.push(`${nome}: sem o manifesto`);

  for (const [, css] of texto.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) conferirCss(css, nome);
  for (const [, tipo, js] of texto.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!tipo.includes('application/json')) conferirJs(js, nome);
  }

  // o texto dos blocos de código vem escapado, então só tags de verdade casam aqui
  const semScripts = texto.replace(/(<script[^>]*>)[\s\S]*?<\/script>/g, '$1</script>');
  for (const [tag, elemento] of semScripts.matchAll(/<([a-z][a-z0-9-]*)(?:\s+(?:"[^"]*"|'[^']*'|[^>"'])*)?>/gi)) {
    const a = atributos(tag.slice(elemento.length + 1));
    const tipo = elemento.toLowerCase();
    const carregadas = [a.src, a.poster, tipo === 'object' ? a.data : undefined, tipo === 'link' ? a.href : undefined]
      .concat(a.srcset?.split(',').map((s) => s.trim().split(/\s+/)[0]))
      .filter(Boolean);
    const navegaveis = [tipo === 'a' ? (a.href ?? a['data-href']) : undefined].filter(Boolean);

    for (const url of carregadas) {
      if (externa(url)) erros.push(`${nome}: carrega URL externa ${url}`);
    }
    for (const url of [...carregadas, ...navegaveis]) {
      if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) continue; // externa, data:, mailto:
      const alvo = arquivoDe(url, arquivo);
      if (!existsSync(alvo) || !statSync(alvo).isFile()) {
        erros.push(`${nome}: link interno quebrado ${url}`);
        continue;
      }
      const ancora = url.split('#')[1];
      if (ancora && !readFileSync(alvo, 'utf8').includes(`id="${ancora}"`)) {
        erros.push(`${nome}: âncora inexistente ${url}`);
      }
    }
  }
}

// --- manifesto ---
const distintos = new Set(manifestos.values());
if (distintos.size > 1) erros.push('as páginas têm manifestos diferentes');

const manifesto = JSON.parse([...distintos][0] ?? '[]');
const yamls = readdirSync(conteudo).filter((f) => f.endsWith('.yaml'));

if (manifesto.length !== TOTAL) erros.push(`manifesto lista ${manifesto.length} etapas, esperadas ${TOTAL}`);
if (manifesto.length !== yamls.length) {
  erros.push(`manifesto lista ${manifesto.length} etapas, o conteúdo tem ${yamls.length}`);
}

const vistos = new Set();
for (const etapa of manifesto) {
  for (const id of etapa.ids) {
    if (vistos.has(id)) erros.push(`id repetido no manifesto: ${id}`);
    vistos.add(id);
  }
  const pagina = join(dist, etapa.url, 'index.html');
  if (!existsSync(pagina)) {
    erros.push(`manifesto aponta para página inexistente: ${etapa.url}`);
    continue;
  }
  const ids = [...readFileSync(pagina, 'utf8').matchAll(/\sdata-check="([^"]+)"/g)].map((m) => m[1]);
  if (ids.join() !== etapa.ids.join()) {
    erros.push(`G${etapa.n}: data-check da página [${ids}] difere do manifesto [${etapa.ids}]`);
  }
}

if (erros.length > 0) {
  for (const erro of erros) console.error(`ERRO ${erro}`);
  console.error(`check-dist: ${erros.length} erro(s)`);
  process.exit(1);
}

const paginas = manifestos.size;
console.log(`check-dist: ok (${paginas} páginas, ${manifesto.length} etapas, ${vistos.size} confirmações)`);