// Lê guide/expected/NN.txt (gravado por scripts/record-expected.sh) e divide em blocos.
// Formato de cada bloco: "$ comando", a saída (opcional) e "(saída: N)".

export interface Bloco {
  comando: string;
  saida: string;
  codigo: number;
}

const FIM = /^\(saída: (\d+)\)$/;
const REF = /^(\d{2})#([1-9]\d*)$/;

export function dividirBlocos(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  let comando: string | null = null;
  let saida: string[] = [];

  for (const linha of texto.split('\n')) {
    if (comando === null) {
      if (linha.startsWith('$ ')) comando = linha.slice(2);
      else if (linha.trim() !== '') throw new Error(`linha fora de um bloco: "${linha}"`);
      continue;
    }
    const fim = FIM.exec(linha);
    if (fim) {
      blocos.push({ comando, saida: saida.join('\n'), codigo: Number(fim[1]) });
      comando = null;
      saida = [];
    } else {
      saida.push(linha);
    }
  }

  if (comando !== null) throw new Error(`bloco sem "(saída: N)": "${comando}"`);
  return blocos;
}

/** arquivos: mapa "NN" -> conteúdo de NN.txt */
export function buscarBloco(
  arquivos: Record<string, string>,
  ref: string,
  comandoEsperado?: string,
): Bloco {
  const m = REF.exec(ref);
  if (!m) throw new Error(`expected "${ref}": use o formato "NN#k"`);
  const [, arquivo, k] = m as unknown as [string, string, string];

  const texto = arquivos[arquivo];
  if (texto === undefined) throw new Error(`expected "${ref}": não existe expected/${arquivo}.txt`);

  const blocos = dividirBlocos(texto);
  const bloco = blocos[Number(k) - 1];
  if (!bloco) {
    throw new Error(`expected "${ref}": expected/${arquivo}.txt tem só ${blocos.length} blocos`);
  }
  if (comandoEsperado !== undefined && bloco.comando !== comandoEsperado) {
    throw new Error(
      `expected "${ref}": comando_esperado não confere.\n  esperado: ${comandoEsperado}\n  no bloco: ${bloco.comando}`,
    );
  }
  return bloco;
}
