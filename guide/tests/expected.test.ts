import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buscarBloco, dividirBlocos } from '../src/lib/expected';

const ler = (n: string) => readFileSync(new URL(`../expected/${n}.txt`, import.meta.url), 'utf8');
const arquivos = { '01': ler('01') };

describe('expected', () => {
  it('divide os arquivos gravados', () => {
    const contagem = ['01', '02', '03', '04', '05', '06', '07', '08'].map((n) => dividirBlocos(ler(n)).length);
    expect(contagem).toEqual([10, 4, 5, 4, 5, 3, 1, 3]);
  });

  it('mantém a saída sem alteração, com o código', () => {
    expect(dividirBlocos('$ a\n  x\n\ny \n(saída: 2)\n\n$ b\n(saída: 0)\n')).toEqual([
      { comando: 'a', saida: '  x\n\ny ', codigo: 2 },
      { comando: 'b', saida: '', codigo: 0 },
    ]);
  });

  it('busca o bloco NN#k, a partir de 1', () => {
    expect(buscarBloco(arquivos, '01#1').comando).toBe('dig @$LAB_NET.5 api.requestlab.test +short');
  });

  it('falha com referência, arquivo, bloco ou comando errados', () => {
    expect(() => buscarBloco(arquivos, '1#1')).toThrow(/formato/);
    expect(() => buscarBloco(arquivos, '01#0')).toThrow(/formato/);
    expect(() => buscarBloco(arquivos, '09#1')).toThrow(/não existe/);
    expect(() => buscarBloco(arquivos, '01#11')).toThrow(/só 10 blocos/);
    expect(() => buscarBloco(arquivos, '01#1', 'dig outro')).toThrow(/não confere/);
  });

  it('falha com arquivo malformado', () => {
    expect(() => dividirBlocos('$ a\nx\n')).toThrow(/sem/);
    expect(() => dividirBlocos('x\n')).toThrow(/fora de um bloco/);
  });
});
