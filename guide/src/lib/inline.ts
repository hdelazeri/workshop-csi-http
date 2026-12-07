// Única conversão de texto do conteúdo para HTML: `código`, **negrito** e links. Sem HTML cru.

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

const TOKEN = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g;

export function inline(texto: string): string {
  let html = '';
  let fim = 0;
  for (const m of texto.matchAll(TOKEN)) {
    html += escapar(texto.slice(fim, m.index));
    const [tudo, codigo, negrito, rotulo, url] = m;
    if (codigo !== undefined) {
      html += `<code>${escapar(codigo)}</code>`;
    } else if (negrito !== undefined) {
      html += `<strong>${inline(negrito)}</strong>`;
    } else if (rotulo !== undefined && url !== undefined) {
      const externo = url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
      html += `<a href="${escapar(url)}"${externo}>${inline(rotulo)}</a>`;
    }
    fim = m.index + tudo.length;
  }
  return html + escapar(texto.slice(fim));
}
