// Esquema de uma etapa do guia. A fase é a chave do mapa, então a ordem vem do formato.
import { z } from 'zod';
import { arquivosExpected } from './arquivos-expected';
import { buscarBloco } from './expected';
import { errosDaFrase, FASES, type Fase } from './frases';

export const LETRA_DA_FASE: Record<Fase, string> = {
  preparar: 'p',
  investigar: 'i',
  diagnostico: 'd',
  corrigir: 'c',
  prevenir: 'v',
};

const texto = z.string().trim().min(1);

const comando = z.union([
  z.strictObject({ texto }),
  z.strictObject({ expected: texto, comando_esperado: texto.optional() }),
]);

const atividade = z.strictObject({
  id: texto,
  titulo: texto,
  instrucao: texto,
  onde: z.enum(['maquina', 'laboratorio', 'navegador']).default('laboratorio'),
  comandos: z.array(comando).default([]),
  texto: z.array(texto).default([]),
  dicas: z
    .array(texto)
    .refine((d) => d.length === 0 || d.length === 3, 'use zero ou três dicas')
    .default([]),
  frase: texto,
  revisar: texto.optional(),
});

const lista = z.array(atividade).min(1);

export const etapaSchema = z
  .strictObject({
    n: z.number().int().min(0).max(9),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    titulo: texto,
    chamado: texto.optional(),
    intro: z.array(texto).default([]),
    atividades: lista.optional(),
    fases: z
      .strictObject({
        preparar: lista,
        investigar: lista,
        diagnostico: lista,
        corrigir: lista,
        prevenir: lista,
      })
      .optional(),
    mapa: z
      .array(z.strictObject({ sintoma: texto, comando: texto, prova: texto, observar: texto }))
      .default([]),
    problemas: z.array(z.strictObject({ titulo: texto, texto: z.array(texto).min(1) })).default([]),
  })
  .superRefine((etapa, ctx) => {
    const erro = (message: string) => ctx.addIssue({ code: 'custom', message });
    const semFases = etapa.n === 0 || etapa.n === 9;
    const nn = String(etapa.n).padStart(2, '0');

    if (semFases && (!etapa.atividades || etapa.fases)) erro('G0 e G9 usam "atividades"');
    if (!semFases && (!etapa.fases || etapa.atividades)) erro('G1 a G8 usam "fases"');
    if (!semFases && !etapa.chamado) erro('G1 a G8 precisam de "chamado"');

    const ids = new Set<string>();
    const grupos: [Fase | null, z.infer<typeof lista>][] = etapa.fases
      ? FASES.map((fase) => [fase, etapa.fases![fase]])
      : [[null, etapa.atividades ?? []]];

    for (const [fase, atividades] of grupos) {
      const letra = fase ? LETRA_DA_FASE[fase] : '';
      const formato = new RegExp(`^g${nn}-${letra}[1-9]\\d*$`);

      for (const a of atividades) {
        if (!formato.test(a.id)) erro(`${a.id}: o id deve ser g${nn}-${letra}<índice>`);
        if (ids.has(a.id)) erro(`${a.id}: id duplicado`);
        ids.add(a.id);

        for (const e of errosDaFrase(a.frase, fase)) erro(`${a.id}: ${e}`);
        if (fase === 'investigar' && a.dicas.length !== 3) {
          erro(`${a.id}: investigação precisa de exatamente três dicas`);
        }
        for (const c of a.comandos) {
          if (!('expected' in c)) continue;
          try {
            buscarBloco(arquivosExpected, c.expected, c.comando_esperado);
          } catch (e) {
            erro(`${a.id}: ${(e as Error).message}`);
          }
        }
      }
    }
  });

export type DadosEtapa = z.infer<typeof etapaSchema>;
export type DadosAtividade = z.infer<typeof atividade>;

export function atividadesDe(etapa: DadosEtapa): DadosAtividade[] {
  return etapa.fases ? FASES.flatMap((fase) => etapa.fases![fase]) : (etapa.atividades ?? []);
}
