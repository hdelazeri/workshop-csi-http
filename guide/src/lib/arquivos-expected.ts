// Incorpora expected/*.txt no build: o site final não faz requisição para buscá-los.
const modulos = import.meta.glob<string>('../../expected/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const arquivosExpected: Record<string, string> = Object.fromEntries(
  Object.entries(modulos).map(([caminho, texto]) => [
    caminho.slice(caminho.lastIndexOf('/') + 1, -'.txt'.length),
    texto,
  ]),
);
