import { describe, expect, it } from 'vitest';
import {
  CHAVE,
  criarArmazenamento,
  decodificar,
  estadoDaEtapa,
  etapaLiberada,
  faltam,
  fasesLiberadas,
  liberadoAte,
  liberar,
  marcar,
  primeiraIncompleta,
  type EtapaManifesto,
  type Marcas,
} from '../src/lib/progresso';

const etapa = (n: number, ids: string[]): EtapaManifesto => ({
  n,
  slug: `e${n}`,
  url: `/etapas/${n}/`,
  titulo: `E${n}`,
  ids,
});
const manifesto = [etapa(0, ['a', 'b']), etapa(1, ['c']), etapa(2, ['d'])];
const com = (...ids: string[]): Marcas => Object.fromEntries(ids.map((id) => [id, true as const]));

describe('bloqueio entre etapas', () => {
  it('a primeira etapa está sempre aberta', () => {
    expect(etapaLiberada(manifesto, 0, {})).toBe(true);
    expect(etapaLiberada(manifesto, 1, {})).toBe(false);
  });

  it('a etapa k só abre com todas as anteriores completas', () => {
    expect(etapaLiberada(manifesto, 1, com('a'))).toBe(false);
    expect(etapaLiberada(manifesto, 1, com('a', 'b'))).toBe(true);
    expect(etapaLiberada(manifesto, 2, com('a', 'b'))).toBe(false);
    expect(etapaLiberada(manifesto, 2, com('a', 'c'))).toBe(false);
    expect(etapaLiberada(manifesto, 2, com('a', 'b', 'c'))).toBe(true);
  });

  it('desmarcar bloqueia de novo as seguintes', () => {
    const tudo = com('a', 'b', 'c');
    const sem = marcar(tudo, 'a', false);
    expect(etapaLiberada(manifesto, 1, sem)).toBe(false);
    expect(etapaLiberada(manifesto, 2, sem)).toBe(false);
    expect(tudo).toEqual(com('a', 'b', 'c'));
  });

  it('acha a primeira etapa incompleta', () => {
    expect(primeiraIncompleta(manifesto, {})?.n).toBe(0);
    expect(primeiraIncompleta(manifesto, com('a', 'b', 'd'))?.n).toBe(1);
    expect(primeiraIncompleta(manifesto, com('a', 'b', 'c', 'd'))).toBeUndefined();
  });

  it('classifica cada etapa', () => {
    const marcas = com('a', 'b', 'd');
    expect([0, 1, 2].map((n) => estadoDaEtapa(manifesto, n, marcas))).toEqual([
      'concluida',
      'atual',
      'bloqueada',
    ]);
  });

  it('conta o que falta', () => {
    expect(faltam(['a', 'b'], com('b', 'x'))).toBe(1);
  });
});

describe('atalho do apresentador', () => {
  it('abre até a etapa pedida sem marcar confirmações', () => {
    const marcas = liberar({}, 2);
    expect(liberadoAte(marcas)).toBe(2);
    expect([0, 1, 2].map((n) => etapaLiberada(manifesto, n, marcas))).toEqual([true, true, true]);
    expect(faltam(['a', 'b', 'c', 'd'], marcas)).toBe(4);
    expect(primeiraIncompleta(manifesto, marcas)?.n).toBe(2);
  });

  it('depois do atalho, o bloqueio volta a valer a partir da etapa liberada', () => {
    expect(etapaLiberada(manifesto, 2, liberar({}, 1))).toBe(false);
    expect(etapaLiberada(manifesto, 2, { ...liberar({}, 1), ...com('c') })).toBe(true);
  });

  it('as etapas puladas ficam abertas, e só uma é a atual', () => {
    expect([0, 1, 2].map((n) => estadoDaEtapa(manifesto, n, liberar({}, 2)))).toEqual([
      'aberta',
      'aberta',
      'atual',
    ]);
  });

  it('um atalho menor não fecha o que um maior abriu', () => {
    expect(liberadoAte(liberar(liberar({}, 2), 1))).toBe(2);
  });

  it('sobrevive à gravação e à leitura', () => {
    expect(liberadoAte(decodificar(JSON.stringify(liberar({}, 2))))).toBe(2);
  });
});

describe('fases em ordem', () => {
  const ids = { preparar: ['p'], investigar: ['i'], diagnostico: ['d'], corrigir: ['c'], prevenir: ['v'] };
  const abertas = (...m: string[]) =>
    Object.entries(fasesLiberadas(ids, com(...m)))
      .filter(([, aberta]) => aberta)
      .map(([fase]) => fase);

  it('preparar e investigar abrem juntas', () => {
    expect(abertas()).toEqual(['preparar', 'investigar']);
    expect(abertas('p')).toEqual(['preparar', 'investigar']);
    expect(abertas('i')).toEqual(['preparar', 'investigar']);
  });

  it('as demais abrem uma de cada vez', () => {
    expect(abertas('p', 'i')).toEqual(['preparar', 'investigar', 'diagnostico']);
    expect(abertas('p', 'i', 'd')).toEqual(['preparar', 'investigar', 'diagnostico', 'corrigir']);
    expect(abertas('p', 'i', 'd', 'c')).toHaveLength(5);
  });

  it('desmarcar uma fase anterior fecha todas as seguintes', () => {
    expect(abertas('p', 'd', 'c', 'v')).toEqual(['preparar', 'investigar']);
  });
});

describe('armazenamento', () => {
  const falso = () => {
    const dados = new Map<string, string>();
    return {
      dados,
      getItem: (k: string) => dados.get(k) ?? null,
      setItem: (k: string, v: string) => void dados.set(k, v),
      removeItem: (k: string) => void dados.delete(k),
    };
  };

  it('grava na chave da spec, persiste e apaga', () => {
    const storage = falso();
    const a = criarArmazenamento(() => storage);
    a.gravar(com('a'));
    expect(a.persistente).toBe(true);
    expect(JSON.parse(storage.dados.get(CHAVE)!)).toEqual({ a: true });
    expect(criarArmazenamento(() => storage).ler()).toEqual(com('a'));
    a.apagar();
    expect(a.ler()).toEqual({});
    expect(storage.dados.size).toBe(0);
  });

  it('funciona em memória quando o acesso lança', () => {
    const a = criarArmazenamento(() => {
      throw new Error('SecurityError');
    });
    expect(a.persistente).toBe(false);
    a.gravar(com('a'));
    expect(a.ler()).toEqual(com('a'));
    a.apagar();
    expect(a.ler()).toEqual({});
  });

  it('passa para a memória se a escrita falhar no meio', () => {
    const storage = falso();
    const a = criarArmazenamento(() => storage);
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    a.gravar(com('a'));
    expect(a.persistente).toBe(false);
    expect(a.ler()).toEqual(com('a'));
  });

  it('ignora conteúdo inválido', () => {
    for (const texto of [null, '', '{', '[1]', '3', 'null']) expect(decodificar(texto)).toEqual({});
    expect(decodificar('{"a":true,"b":false,"c":"x"}')).toEqual(com('a'));
  });
});
