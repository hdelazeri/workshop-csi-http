# CSI: HTTP

Laboratório 100% Docker do workshop *CSI: HTTP* (TDC Porto Alegre 2026), derivado da série de artigos *From Enter to 200 OK*.

Você sobe o laboratório na sua máquina, recebe um "chamado" (um sintoma) e investiga com `dig`, `curl`, `openssl` e o DevTools de um Chromium que roda dentro do próprio laboratório. São 8 cenários de falha em DNS, TLS, CORS e cookies.

Nada é alterado na sua máquina: nem `/etc/hosts`, nem os certificados confiáveis do seu sistema.

## Pré-requisitos

- Docker com Compose v2 (`docker compose version` precisa responder).
- Git, para clonar o repositório.
- As portas `3000` e `8080` livres.

## Como subir

```bash
git clone https://github.com/hdelazeri/workshop-csi-http.git
cd workshop-csi-http
docker compose pull
docker compose up -d --no-build
```

Todos os comandos deste README rodam na pasta do repositório.

Confira se está tudo no ar:

```bash
docker compose exec client lab check
```

O esperado é `ok` nas três linhas (`DNS`, `TLS` e `HTTP`).

## Como usar

Abra o guia em <http://localhost:8080> e siga as etapas: é o passo a passo do workshop. Se a porta estiver ocupada, escreva `GUIA_PORT=8090` no arquivo `.env` e suba de novo.

Entre no terminal do laboratório:

```bash
docker compose exec client bash
```

Abra o navegador do laboratório em <http://localhost:3000>. Dentro dele, a aplicação fica em `https://app.frontlab.test`. Esse endereço só existe dentro do laboratório.

Dentro do terminal do laboratório:

| Comando | O que faz |
| --- | --- |
| `lab check` | confere DNS, TLS e HTTP |
| `lab status` | mostra o cenário ativo (`-v` mostra o estado de cada camada, o que entrega a resposta) |
| `lab break N` | ativa o cenário `N` (1 a 8) e mostra o chamado |
| `lab fix N` | corrige o cenário `N` (recusa se outro estiver ativo) |
| `lab reset` | volta tudo ao estado saudável |

O cenário 2 se corrige sozinho em cerca de 30 segundos: rode `lab break 2` imediatamente antes de investigar.

## Instalação offline

Para usar sem baixar as imagens, você precisa da pasta do repositório e do arquivo `requestlab-<arch>.tar.gz` (por exemplo, no pendrive do workshop). Use `amd64` para processadores Intel ou AMD e `arm64` para Apple Silicon e outros ARM. O exemplo é para `arm64`:

```bash
docker load -i requestlab-arm64.tar.gz
docker compose up -d --no-build
```

## Selftest

Percorre os cenários e confere o comportamento do laboratório:

```bash
docker compose exec client lab-selftest
```

A última linha esperada é `resultado: 48 ok, 0 falhas`.

## Como derrubar

```bash
docker compose down -v
```

O `-v` apaga também os certificados e o estado do laboratório. Para remover ainda as imagens baixadas:

```bash
docker compose down -v --rmi all
```

## Problemas comuns

**A porta `3000` ou `8080` está ocupada.** Pare o programa que está usando a porta e rode `docker compose up -d --no-build` de novo.

**A rede `172.28.0.0/24` conflita com outra (VPN, por exemplo).** Rode `docker compose down`, crie na pasta do repositório um arquivo `.env` com outro prefixo (só os três primeiros números) e suba de novo com `docker compose up -d --no-build`:

```
LAB_NET=172.29.0
```

Os exemplos do guia usam o prefixo padrão, `172.28.0`.

**Você já tinha subido o laboratório antes.** Os certificados antigos continuam no volume. Recomece do zero com `docker compose down -v` e suba de novo.

## Desenvolvimento

Para construir as imagens a partir do código, em vez de baixá-las:

```bash
docker compose up -d --build
```

Antes, crie um arquivo `.env` com `LAB_TAG=dev`. Sem ele, as imagens construídas na sua máquina recebem o mesmo nome das publicadas.
