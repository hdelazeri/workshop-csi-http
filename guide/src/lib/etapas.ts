// Carrega a coleção em ordem, monta o manifesto e imprime os avisos do conteúdo (uma vez).
import { getCollection } from 'astro:content';
import { atividadesDe, type DadosEtapa } from './esquema';
import { avisosDaFrase } from './frases';
import type { EtapaManifesto } from './progresso';

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

export const caminho = (rota = '') => `${base}${rota}`;
export const nn = (n: number) => String(n).padStart(2, '0');
export const urlDaEtapa = (e: Pick<DadosEtapa, 'n' | 'slug'>) => caminho(`etapas/${nn(e.n)}-${e.slug}/`);

let avisado = false;

export async function carregarEtapas(): Promise<DadosEtapa[]> {
  const etapas = (await getCollection('etapas'))
    .map((entrada) => entrada.data)
    .sort((a, b) => a.n - b.n);

  etapas.forEach((etapa, i) => {
    // sem buracos nem repetição: o bloqueio depende da ordem
    if (etapa.n !== i) throw new Error(`etapas fora de sequência: esperada a ${i}, veio a ${etapa.n}`);
  });

  if (!avisado) {
    avisado = true;
    for (const a of etapas.flatMap(atividadesDe)) {
      for (const aviso of avisosDaFrase(a.frase)) console.warn(`[frases] ${a.id}: ${aviso}`);
      if (a.revisar) console.warn(`[revisar] ${a.id}: ${a.revisar}`);
    }
  }
  return etapas;
}

export function manifestoDe(etapas: DadosEtapa[]): EtapaManifesto[] {
  return etapas.map((e) => ({
    n: e.n,
    slug: e.slug,
    url: urlDaEtapa(e),
    titulo: e.titulo,
    ids: atividadesDe(e).map((a) => a.id),
  }));
}
