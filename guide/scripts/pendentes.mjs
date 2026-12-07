// Lista as atividades com "revisar" pendente.
import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

const dir = new URL('../src/content/etapas/', import.meta.url);
let total = 0;

for (const nome of readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort()) {
  const etapa = parse(readFileSync(new URL(nome, dir), 'utf8'));
  const atividades = etapa.fases ? Object.values(etapa.fases).flat() : etapa.atividades;
  for (const a of atividades.filter((x) => x.revisar)) {
    console.log(`${a.id} (${nome}): ${a.revisar}`);
    total++;
  }
}
console.log(`${total} pendente(s)`);
