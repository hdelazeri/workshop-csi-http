// Regras das frases de confirmação (spec 11). Usadas no esquema do conteúdo e nos testes.

export const FASES = ['preparar', 'investigar', 'diagnostico', 'corrigir', 'prevenir'] as const;
export type Fase = (typeof FASES)[number];

const INICIO = /^(Percebi que|Consegui perceber que|Entendi que|Concluí que)[ ,]/;
const IP = /\b\d{1,3}\.\d{1,3}\.\d{1,3}(\.\d{1,3})?\b/;
export const MINIMO = 40;

/** Erros que quebram o build. fase = null nas etapas sem fases (G0 e G9). */
export function errosDaFrase(frase: string, fase: Fase | null): string[] {
  const erros: string[] = [];
  const inicio = INICIO.exec(frase)?.[1];

  if (!inicio) {
    erros.push('regra 1: comece com "Percebi que", "Consegui perceber que", "Entendi que" ou "Concluí que"');
  }
  if (frase.length < MINIMO) {
    erros.push(`regra 2: use ao menos ${MINIMO} caracteres (tem ${frase.length})`);
  }
  // pontos dentro de crases (api.requestlab.test) não encerram a frase
  const semCodigo = frase.replace(/`[^`]*`/g, 'x').trim();
  if (/\n/.test(frase.trim()) || /[.!?…]["')]*\s+\S/.test(semCodigo)) {
    erros.push('regra 2: use uma frase só');
  }
  if (inicio === 'Concluí que' && fase !== 'diagnostico') {
    erros.push('regra 3: "Concluí que" só é aceito na fase diagnostico');
  }
  if (fase === 'diagnostico' && inicio !== 'Concluí que') {
    erros.push('regra 3: na fase diagnostico a frase começa com "Concluí que"');
  }
  if (IP.test(frase)) {
    erros.push('regra 4: sem IP literal, use o nome do serviço');
  }
  return erros;
}

/** Avisos que não quebram o build: a revisão é humana. */
export function avisosDaFrase(frase: string): string[] {
  return /`[^`]+`/.test(frase) ? [] : ['regra 5: nenhum comando ou termo técnico entre crases'];
}
