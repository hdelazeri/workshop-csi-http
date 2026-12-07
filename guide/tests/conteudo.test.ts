import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { etapaSchema } from '../src/lib/esquema';
import { inline } from '../src/lib/inline';

const dir = new URL('../src/content/etapas/', import.meta.url);
const ler = (nome: string) => parse(readFileSync(new URL(nome, dir), 'utf8'));
const erros = (dados: unknown) => etapaSchema.safeParse(dados).error?.issues.map((i) => i.message) ?? [];
// uma cópia da G1 com um defeito
const g1 = (mudar: (etapa: any) => void) => {
  const etapa = ler('01-outra-coisa.yaml');
  mudar(etapa);
  return erros(etapa).join('\n');
};

describe('esquema', () => {
  it('aceita todo o conteúdo', () => {
    for (const nome of readdirSync(dir)) expect(erros(ler(nome)), nome).toEqual([]);
  });

  it('recusa id duplicado ou com a letra de outra fase', () => {
    expect(g1((e) => (e.fases.investigar[1].id = 'g01-i1'))).toMatch(/duplicado/);
    expect(g1((e) => (e.fases.investigar[0].id = 'g01-p9'))).toMatch(/g01-i<índice>/);
  });

  it('recusa atividade sem frase ou com frase que viola as regras', () => {
    expect(g1((e) => delete e.fases.preparar[0].frase)).not.toBe('');
    expect(g1((e) => (e.fases.preparar[0].frase = ['a', 'b']))).not.toBe('');
    expect(g1((e) => (e.fases.preparar[0].frase = 'Concluí o passo'))).toMatch(/regra 1/);
  });

  it('exige três dicas na investigação e zero ou três nas outras', () => {
    expect(g1((e) => delete e.fases.investigar[0].dicas)).toMatch(/três dicas/);
    expect(g1((e) => (e.fases.preparar[0].dicas = ['uma']))).toMatch(/zero ou três/);
  });

  it('recusa expected inexistente ou divergente', () => {
    expect(g1((e) => (e.fases.investigar[1].comandos[0] = { expected: '01#99' }))).toMatch(/blocos/);
    expect(g1((e) => (e.fases.investigar[1].comandos[0].expected = '01#2'))).toMatch(/não confere/);
  });

  it('recusa fase faltando e campo desconhecido', () => {
    expect(g1((e) => delete e.fases.prevenir)).not.toBe('');
    expect(g1((e) => (e.fases.preparar[0].frases = 'x'))).not.toBe('');
  });
});

describe('inline', () => {
  it('converte código, negrito e links e escapa o resto', () => {
    expect(inline('`a<b>` **n `c`** <i>')).toBe(
      '<code>a&lt;b&gt;</code> <strong>n <code>c</code></strong> &lt;i&gt;',
    );
    expect(inline('[x](http://localhost:3000)')).toContain('href="http://localhost:3000"');
    expect(inline('[x](javascript:alert(1))')).not.toContain('<a');
  });
});
