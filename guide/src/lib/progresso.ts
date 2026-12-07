// Armazenamento e bloqueio: funções puras, sem DOM.
import { FASES, type Fase } from './frases';

export const CHAVE = 'requestlab.guia.v1';

export interface EtapaManifesto {
  n: number;
  slug: string;
  url: string;
  titulo: string;
  ids: string[];
}

export type Marcas = Record<string, true>;
/** aberta: incompleta e acessível, mas pulada pelo atalho do apresentador. */
export type EstadoEtapa = 'concluida' | 'atual' | 'aberta' | 'bloqueada';

export function faltam(ids: readonly string[], marcas: Marcas): number {
  return ids.filter((id) => marcas[id] !== true).length;
}

// O atalho do apresentador fica no mesmo mapa, com um nome que não é id de atividade:
// assim Recomeçar apaga junto e nenhuma confirmação é marcada por ninguém.
const LIBERACAO = /^liberado:(\d+)$/;

/** Maior etapa aberta pelo apresentador (0: nenhuma). */
export function liberadoAte(marcas: Marcas): number {
  return Object.keys(marcas).reduce((maior, chave) => {
    const m = LIBERACAO.exec(chave);
    return m ? Math.max(maior, Number(m[1])) : maior;
  }, 0);
}

export function liberar(marcas: Marcas, n: number): Marcas {
  return n > liberadoAte(marcas) ? { ...marcas, [`liberado:${n}`]: true } : marcas;
}

/** O manifesto precisa estar em ordem de n. */
export function primeiraIncompleta(
  manifesto: readonly EtapaManifesto[],
  marcas: Marcas,
): EtapaManifesto | undefined {
  const inicio = liberadoAte(marcas);
  return manifesto.find((etapa) => etapa.n >= inicio && faltam(etapa.ids, marcas) > 0);
}

/**
 * A etapa k só abre com todas as confirmações das anteriores marcadas. Depois de um
 * liberar(N), as anteriores à N deixam de ser exigidas.
 */
export function etapaLiberada(
  manifesto: readonly EtapaManifesto[],
  n: number,
  marcas: Marcas,
): boolean {
  const inicio = liberadoAte(marcas);
  return manifesto
    .filter((e) => e.n >= inicio && e.n < n)
    .every((e) => faltam(e.ids, marcas) === 0);
}

export function estadoDaEtapa(
  manifesto: readonly EtapaManifesto[],
  n: number,
  marcas: Marcas,
): EstadoEtapa {
  if (!etapaLiberada(manifesto, n, marcas)) return 'bloqueada';
  const etapa = manifesto.find((e) => e.n === n);
  if (etapa && faltam(etapa.ids, marcas) === 0) return 'concluida';
  return primeiraIncompleta(manifesto, marcas)?.n === n ? 'atual' : 'aberta';
}

/** preparar e investigar abrem juntas; as demais, em ordem. */
export function fasesLiberadas(
  idsPorFase: Partial<Record<Fase, readonly string[]>>,
  marcas: Marcas,
): Record<Fase, boolean> {
  const completa = (fase: Fase) => faltam(idsPorFase[fase] ?? [], marcas) === 0;
  const diagnostico = completa('preparar') && completa('investigar');
  const corrigir = diagnostico && completa('diagnostico');
  const prevenir = corrigir && completa('corrigir');
  const abertas = [true, true, diagnostico, corrigir, prevenir];
  return Object.fromEntries(FASES.map((fase, i) => [fase, abertas[i]])) as Record<Fase, boolean>;
}

export function marcar(marcas: Marcas, id: string, marcado: boolean): Marcas {
  const novas = { ...marcas };
  if (marcado) novas[id] = true;
  else delete novas[id];
  return novas;
}

/** Texto inválido ou de outro formato vira progresso vazio. */
export function decodificar(texto: string | null | undefined): Marcas {
  if (!texto) return {};
  try {
    const dados: unknown = JSON.parse(texto);
    if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) return {};
    return Object.fromEntries(
      Object.entries(dados).filter(([, v]) => v === true),
    ) as Marcas;
  } catch {
    return {};
  }
}

/** Reserva para quando o localStorage está bloqueado: vale só enquanto a aba existir. */
export interface Reserva {
  ler(): string | null;
  gravar(texto: string | null): void;
}

export function reservaEmMemoria(): Reserva {
  let valor: string | null = null;
  return { ler: () => valor, gravar: (texto) => void (valor = texto) };
}

export interface Armazenamento {
  /** false: o progresso não sobrevive ao fechamento da página */
  readonly persistente: boolean;
  ler(): Marcas;
  gravar(marcas: Marcas): void;
  apagar(): void;
}

type StorageMinimo = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** obter() é uma função porque o simples acesso a window.localStorage pode lançar. */
export function criarArmazenamento(
  obter: () => StorageMinimo,
  reserva: Reserva = reservaEmMemoria(),
): Armazenamento {
  let storage: StorageMinimo | null = null;
  try {
    const candidato = obter();
    const sonda = `${CHAVE}.sonda`;
    candidato.setItem(sonda, '1');
    candidato.removeItem(sonda);
    storage = candidato;
  } catch {
    storage = null;
  }

  const desistir = () => void (storage = null);

  return {
    get persistente() {
      return storage !== null;
    },
    ler() {
      if (storage) {
        try {
          return decodificar(storage.getItem(CHAVE));
        } catch {
          desistir();
        }
      }
      return decodificar(reserva.ler());
    },
    gravar(marcas) {
      const texto = JSON.stringify(marcas);
      reserva.gravar(texto);
      try {
        storage?.setItem(CHAVE, texto);
      } catch {
        desistir();
      }
    },
    apagar() {
      reserva.gravar(null);
      try {
        storage?.removeItem(CHAVE);
      } catch {
        desistir();
      }
    },
  };
}
