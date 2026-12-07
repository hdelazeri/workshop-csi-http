# Guia de uso: `scripts/record-expected.sh`

Grava a saída real dos comandos de diagnóstico de cada cenário (1 a 8) em `guide/expected/0N.txt`. Depois de cada cenário o script **pausa com o cenário ainda ativo**, para você conferir o sintoma no navegador do laboratório.

## Pré-requisitos

- Rodar **no host**, na raiz do repositório (ou de qualquer pasta: o script entra na raiz sozinho).
- Laboratório no ar, incluindo o navegador:

  ```bash
  docker compose up -d pki dns-auth dns-resolver app edge decoy client browser
  ```

- Navegador do laboratório aberto em `http://localhost:3000`, com o DevTools disponível.

## Uso

```bash
scripts/record-expected.sh                # todos os cenários, com pausa
scripts/record-expected.sh --only 3       # só o cenário 3
scripts/record-expected.sh --from 5       # do 5 ao 8
scripts/record-expected.sh --no-pause     # sem pausa (grava tudo direto, sem validar no navegador)
```

## O que o script faz

1. Confere que o `client` está no ar, roda `lab reset` e `lab check`. Se o baseline não estiver verde, ele para.
2. Para cada cenário N:
   1. `lab break N`;
   2. roda os comandos de diagnóstico dentro do `client` e grava tudo em `guide/expected/0N.txt`;
   3. mostra o arquivo gravado e **pausa**, imprimindo o que você deve ver no navegador;
   4. `lab fix N` e `lab check` (se falhar depois do fix, o script para).
3. Ao sair, por qualquer motivo (fim, `q`, erro, Ctrl+C), roda `lab reset` para deixar o laboratório saudável.

## A pausa

| Tecla | Efeito |
| --- | --- |
| `Enter` | validado: corrige o cenário e segue para o próximo |
| `r` | refaz a captura (o cenário continua ativo); útil se algo estava instável |
| `q` | sai (o `lab reset` é executado) |

O que conferir no navegador em cada cenário:

| N | No navegador |
| --- | --- |
| 1 | `https://api.requestlab.test/`: cadeado válido, mas a página do impostor; `/login` imita a API, `/healthz` traz `"server":"decoy"` e `/api/data` devolve JSON com `"scenario":"decoy"` |
| 2 | igual ao 1 (cache do resolver ainda aponta para o decoy); o Chromium também cacheia DNS por ~1 min |
| 3 | `ERR_CERT_AUTHORITY_INVALID` na API; o front (`app.frontlab.test`) segue abrindo |
| 4 | `ERR_CERT_COMMON_NAME_INVALID` |
| 5 | `ERR_CERT_DATE_INVALID` |
| 6 | no front, "Entrar" e "Carregar dados": erro de preflight no Console; Network com `OPTIONS` 403 e nenhum `POST` |
| 7 | erro de wildcard `*` com credenciais no Console |
| 8 | `POST` com 401; na aba Network, o cookie filtrado com o motivo de `SameSite` |

> Se o cenário 8 não mostrar o motivo do cookie filtrado, anote: o guia precisa de outra forma de evidência (ponto crítico da etapa 7).

## Formato da saída

Cada arquivo tem, para cada comando, a linha `$ comando`, a saída e `(saída: código)`:

```text
$ curl -sS https://api.requestlab.test/healthz
curl: (60) SSL certificate problem: unable to get local issuer certificate
...
(saída: 60)
```

O código de saída ajuda a distinguir falha de comando de saída vazia. Os nomes dos arquivos levam só o número, para não entregar a causa. `$LAB_NET` é resolvido dentro do container, então vale para qualquer sub-rede.

## Depois de rodar

- Revise cada arquivo. Os cenários 2 (TTL) e 5 (datas) têm valores que variam entre execuções; use-os como referência, não como texto fixo.
- Os arquivos servem de base para o guia do participante (etapa 11) e para as asserções do selftest (etapa 9).
- Quando todos estiverem validados:

  ```bash
  git add -A && git commit -m "etapa 8: cenários validados" && git tag etapa-8
  ```

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| "o container client não está no ar" | `docker compose up -d pki dns-auth dns-resolver app edge decoy client browser` |
| "o baseline não está verde" | rode `docker compose exec client lab check` e volte à etapa que falha (PKI, DNS, borda ou API) |
| `lab` falha com timeout de confirmação | `docker compose logs <serviço>` do serviço citado na mensagem |
| Navegador não abre em `localhost:3000` | etapa 7 ainda não validada; use `--no-pause` e confira o navegador depois, ou o plano B (projetar o navegador) |
| Script interrompido no meio | o `lab reset` roda sozinho; se não rodar, execute `docker compose exec client lab reset` |
