// Liga o DOM às funções de progresso. Toda regra de bloqueio vive em lib/progresso.ts.
import type { Fase } from '../lib/frases';
import {
  CHAVE,
  criarArmazenamento,
  estadoDaEtapa,
  etapaLiberada,
  faltam,
  fasesLiberadas,
  liberar,
  marcar,
  primeiraIncompleta,
  type EstadoEtapa,
  type EtapaManifesto,
  type Marcas,
  type Reserva,
} from '../lib/progresso';

const PARAMETRO = 'bloqueada';
const ATALHO = 'liberar';
const ROTULO_ESTADO: Record<EstadoEtapa, string> = {
  concluida: 'concluída',
  atual: 'atual',
  aberta: 'aberta',
  bloqueada: 'bloqueada',
};

const $$ = <T extends HTMLElement = HTMLElement>(seletor: string, raiz: ParentNode = document) =>
  [...raiz.querySelectorAll<T>(seletor)];
const $ = <T extends HTMLElement = HTMLElement>(seletor: string, raiz: ParentNode = document) =>
  raiz.querySelector<T>(seletor);

// Sem localStorage, o progresso fica no window.name: a memória da aba, que atravessa a
// troca de página e some quando ela é fechada.
const reservaDaAba: Reserva = {
  ler: () => (window.name.startsWith(`${CHAVE}=`) ? window.name.slice(CHAVE.length + 1) : null),
  gravar: (texto) => void (window.name = texto === null ? '' : `${CHAVE}=${texto}`),
};

const manifesto = JSON.parse($('#guia-manifesto')!.textContent!) as EtapaManifesto[];
const armazenamento = criarArmazenamento(() => window.localStorage, reservaDaAba);
const n = document.body.dataset.etapa === undefined ? null : Number(document.body.dataset.etapa);
let marcas: Marcas = armazenamento.ler();

/** ?liberar=N: o apresentador abre o guia até a etapa N (para cortar um cenário ou resgatar alguém). */
function aplicarAtalho() {
  const url = new URL(location.href);
  const valor = url.searchParams.get(ATALHO);
  if (valor === null) return;

  const alvo = manifesto.find((e) => String(e.n) === valor);
  if (alvo) {
    marcas = liberar(marcas, alvo.n);
    armazenamento.gravar(marcas);
    avisar(`Etapas liberadas até a ${alvo.n}. Nenhuma confirmação foi marcada.`);
  }
  url.searchParams.delete(ATALHO);
  history.replaceState(null, '', url);
}

function avisar(texto: string) {
  const aviso = $('[data-aviso-bloqueio]')!;
  aviso.textContent = texto;
  aviso.hidden = false;
}

/** Redireciona se a etapa aberta estiver bloqueada. */
function guardar(): boolean {
  if (n === null || etapaLiberada(manifesto, n, marcas)) return true;
  document.documentElement.setAttribute('data-guard', '');
  location.replace(`${primeiraIncompleta(manifesto, marcas)!.url}?${PARAMETRO}=${n}`);
  return false;
}

function avisarBloqueio() {
  const url = new URL(location.href);
  const pedida = url.searchParams.get(PARAMETRO);
  if (pedida === null) return;

  const alvo = manifesto.find((e) => String(e.n) === pedida);
  if (alvo && n !== null && !etapaLiberada(manifesto, alvo.n, marcas)) {
    avisar(`Complete a etapa ${n} antes de abrir a ${alvo.n}`);
  }
  url.searchParams.delete(PARAMETRO);
  history.replaceState(null, '', url);
}

function desenharFases() {
  const secoes = $$('[data-fase]');
  if (secoes.length === 0) return;

  const ids = Object.fromEntries(
    secoes.map((s) => [s.dataset.fase, $$('[data-check]', s).map((c) => c.dataset.check!)]),
  ) as Record<Fase, string[]>;
  const abertas = fasesLiberadas(ids, marcas);

  for (const secao of secoes) {
    const aberta = abertas[secao.dataset.fase as Fase];
    $('[data-cadeado]', secao)!.hidden = aberta;
    $('[data-fase-conteudo]', secao)!.hidden = !aberta;
  }
}

function desenharNavegacao() {
  const atual = primeiraIncompleta(manifesto, marcas);

  for (const item of $$('[data-nav]')) {
    const numero = Number(item.dataset.nav);
    const estado = estadoDaEtapa(manifesto, numero, marcas);
    const link = $<HTMLAnchorElement>('[data-nav-link]', item)!;

    item.dataset.estado = estado;
    $('[data-nav-estado]', item)!.textContent = `(${ROTULO_ESTADO[estado]})`;
    if (estado === 'bloqueada') {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    } else {
      link.href = link.dataset.href!;
      link.removeAttribute('aria-disabled');
    }
  }

  const continuar = $<HTMLAnchorElement>('[data-continuar]');
  if (continuar) {
    continuar.href = (atual ?? manifesto.at(-1)!).url;
    continuar.textContent =
      Object.keys(marcas).length === 0 ? 'Começar' : atual ? 'Continuar de onde parei' : 'Rever a última etapa';
  }

  for (const item of $$('[data-resumo]')) {
    const etapa = manifesto.find((e) => e.n === Number(item.dataset.resumo))!;
    $('[data-resumo-texto]', item)!.textContent =
      `${etapa.ids.length - faltam(etapa.ids, marcas)} de ${etapa.ids.length}`;
  }
}

function desenharProgresso() {
  for (const bloco of $$('[data-progresso]')) {
    const ids = bloco.dataset.ids!.split(' ');
    const feitas = ids.length - faltam(ids, marcas);
    const contador = $('[data-contador]', bloco)!;
    const texto = `${feitas} de ${ids.length} confirmações`;

    // reescrever o mesmo texto faria o leitor de tela anunciar de novo
    if (contador.textContent !== texto) contador.textContent = texto;
    bloco.querySelector('progress')!.value = feitas;
  }
}

function desenharProxima() {
  const bloco = $('[data-proxima]');
  const etapa = manifesto.find((e) => e.n === n);
  if (!bloco || !etapa) return;

  const resta = faltam(etapa.ids, marcas);
  const final = bloco.dataset.final !== undefined;
  const verbo = final ? 'concluir' : 'continuar';
  if (!final) {
    $('[data-proxima-bloqueada]', bloco)!.hidden = resta === 0;
    $('[data-proxima-link]', bloco)!.hidden = resta > 0;
  }
  $('[data-proxima-motivo]', bloco)!.textContent =
    resta === 0
      ? final
        ? 'Workshop concluído. Pode fechar esta página.'
        : 'Etapa concluída.'
      : resta === 1
        ? `Falta 1 confirmação para ${verbo}`
        : `Faltam ${resta} confirmações para ${verbo}`;
}

function desenhar() {
  for (const caixa of $$<HTMLInputElement>('[data-check]')) {
    caixa.checked = marcas[caixa.dataset.check!] === true;
  }
  desenharFases();
  desenharNavegacao();
  desenharProgresso();
  desenharProxima();
  $('[data-aviso-armazenamento]')!.hidden = armazenamento.persistente;
}

/** Relê o estado (outra aba, botão Voltar) e confere o bloqueio de novo. */
function sincronizar() {
  marcas = armazenamento.ler();
  if (!guardar()) return;
  desenhar();
  document.documentElement.removeAttribute('data-guard');
}

async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // fora de um contexto seguro (guia aberto por IP) não há navigator.clipboard
    const area = document.createElement('textarea');
    area.value = texto;
    document.body.append(area);
    area.select();
    const copiou = document.execCommand('copy');
    area.remove();
    return copiou;
  }
}

document.addEventListener('change', (evento) => {
  const caixa = evento.target;
  if (!(caixa instanceof HTMLInputElement) || !caixa.dataset.check) return;

  marcas = marcar(armazenamento.ler(), caixa.dataset.check, caixa.checked);
  armazenamento.gravar(marcas);
  desenhar();
});

document.addEventListener('click', async (evento) => {
  const alvo = evento.target as Element;

  const botao = alvo.closest<HTMLButtonElement>('[data-copiar]');
  if (botao) {
    const copiou = await copiar($('[data-comando]', botao.parentElement!)!.textContent!);
    const rotulo = $('[data-copiar-rotulo]', botao)!;
    botao.focus();
    rotulo.textContent = copiou ? 'Copiado' : 'Falhou';
    setTimeout(() => (rotulo.textContent = 'Copiar'), 2000);
    return;
  }

  if (alvo.closest('[data-recomecar]') && confirm('Apagar todas as confirmações marcadas?')) {
    armazenamento.apagar();
    marcas = {};
    desenhar();
  }
});

window.addEventListener('storage', sincronizar);
window.addEventListener('pageshow', (evento) => {
  if (evento.persisted) sincronizar();
});

aplicarAtalho();

if (guardar()) {
  avisarBloqueio();
  sincronizar();
}
