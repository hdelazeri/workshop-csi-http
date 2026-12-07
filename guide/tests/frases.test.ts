import { describe, expect, it } from 'vitest';
import { avisosDaFrase, errosDaFrase, type Fase } from '../src/lib/frases';

const boa = 'Percebi que o `lab status` informa que não há cenário ativo.';
const causa = 'Concluí que o nome aponta para outro servidor, o `decoy`, e não o certo.';
const regras = (frase: string, fase: Fase | null = 'investigar') =>
  errosDaFrase(frase, fase).map((e) => e.slice(0, 7));

describe('regra 1: primeira pessoa e passado', () => {
  it('passa', () => {
    for (const inicio of ['Percebi que', 'Consegui perceber que', 'Entendi que', 'Percebi que,']) {
      expect(errosDaFrase(`${inicio} o resolvedor devolveu o mesmo endereço do autoritativo.`, 'investigar')).toEqual([]);
    }
  });
  it('falha', () => {
    expect(regras('O resolvedor devolveu o mesmo endereço do servidor autoritativo.')).toEqual(['regra 1']);
    expect(regras('Percebi quebras no resolvedor e também no servidor autoritativo.')).toEqual(['regra 1']);
  });
});

describe('regra 2: específica e uma frase só', () => {
  it('passa, mesmo com pontos dentro de crases', () => {
    expect(regras('Percebi que `api.requestlab.test. Outro` aparece no certificado.')).toEqual([]);
  });
  it('falha se for curta', () => {
    expect(regras('Percebi que deu certo.')).toEqual(['regra 2']);
  });
  it('falha com duas frases', () => {
    expect(regras('Percebi que o resolvedor respondeu. O autoritativo também respondeu.')).toEqual(['regra 2']);
  });
});

describe('regra 3: o diagnóstico na hora certa', () => {
  it('passa', () => {
    expect(regras(causa, 'diagnostico')).toEqual([]);
  });
  it('falha com "Concluí que" fora do diagnóstico', () => {
    for (const fase of ['preparar', 'investigar', 'corrigir', 'prevenir', null] as const) {
      expect(regras(causa, fase)).toEqual(['regra 3']);
    }
  });
  it('falha no diagnóstico sem "Concluí que"', () => {
    expect(regras(boa, 'diagnostico')).toEqual(['regra 3']);
  });
});

describe('regra 4: sem IP literal', () => {
  it('passa', () => {
    expect(regras('Percebi que o resolvedor devolveu o endereço do `decoy` no cenário 1.')).toEqual([]);
  });
  it('falha com IP ou prefixo de rede', () => {
    expect(regras('Percebi que o resolvedor devolveu `172.28.0.99` para o nome da API.')).toEqual(['regra 4']);
    expect(regras('Percebi que a rede do laboratório é a 172.28.0 nesta máquina aqui.')).toEqual(['regra 4']);
  });
});

describe('regra 5: termo técnico entre crases (aviso)', () => {
  it('passa', () => {
    expect(avisosDaFrase(boa)).toEqual([]);
  });
  it('avisa sem quebrar o build', () => {
    const frase = 'Percebi que a página abriu com cadeado e sem aviso nenhum.';
    expect(avisosDaFrase(frase)).toHaveLength(1);
    expect(errosDaFrase(frase, 'investigar')).toEqual([]);
  });
});
