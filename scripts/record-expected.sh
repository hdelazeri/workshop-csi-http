#!/usr/bin/env bash
# Grava as saídas esperadas dos 8 cenários em guide/expected/0N.txt.
# Depois de cada cenário, pausa com o cenário AINDA ATIVO para você validar no navegador.
# Roda no host (precisa de docker compose). Veja scripts/record-expected.md.
set -uo pipefail

cd "$(dirname "$0")/.."
OUT=guide/expected
ONLY=""; FROM=1; PAUSE=1

usage() {
  cat <<U
uso: scripts/record-expected.sh [--only N] [--from N] [--no-pause]
  --only N     grava só o cenário N (1-8)
  --from N     começa no cenário N e vai até o 8
  --no-pause   não pausa para validação no navegador
U
}
while [ $# -gt 0 ]; do
  case "$1" in
    --only) ONLY="${2:-}"; shift 2 ;;
    --from) FROM="${2:-}"; shift 2 ;;
    --no-pause) PAUSE=0; shift ;;
    -h|--help) usage; exit 0 ;;
    *) usage; exit 2 ;;
  esac
done
for v in "$ONLY" "$FROM"; do
  [ -z "$v" ] || [[ "$v" =~ ^[1-8]$ ]] || { echo "valor inválido: $v (use 1-8)"; exit 2; }
done

cl() { docker compose exec -T client "$@" </dev/null; }

# --- pré-checagens ---
docker compose version >/dev/null 2>&1 || { echo "docker compose não encontrado"; exit 1; }
cl true 2>/dev/null || { echo "o container client não está no ar. Suba com:"
  echo "  docker compose up -d pki dns-auth dns-resolver app edge decoy client browser"; exit 1; }

mkdir -p "$OUT"
trap 'echo; echo "restaurando o laboratório (lab reset)..."; cl lab reset >/dev/null 2>&1' EXIT

echo "lab reset + lab check (baseline)..."
cl lab reset >/dev/null || { echo "lab reset falhou"; exit 1; }
cl lab check || { echo "o baseline não está verde: corrija antes de gravar."; exit 1; }

# ---------------------------------------------------------------------------
# Comandos de diagnóstico por cenário (rodam dentro do client, com o cenário ativo)
# ---------------------------------------------------------------------------
A=api.requestlab.test
SC="openssl s_client -connect $A:443 -servername $A"
PRE="curl -si -X OPTIONS https://$A/api/data -H 'Origin: https://app.frontlab.test' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type' | tr -d '\\r'"

cmds_1() { cat <<C
dig @\$LAB_NET.5 $A +short
dig @\$LAB_NET.6 $A +short
curl -s http://$A/
curl -s -H 'Host: $A' http://\$LAB_NET.10/healthz
curl -sS https://$A/
curl -sS https://$A/healthz
curl -si https://$A/login | tr -d '\\r' | grep -iE "^HTTP|location|set-cookie"
curl -si -X POST https://$A/api/data | tr -d '\\r' | grep -iE "^HTTP|content-type|^\\{"
$SC -CAfile /certs/ca.pem </dev/null 2>&1 | grep -E "Verify return" | head -1
$SC </dev/null 2>/dev/null | openssl x509 -noout -issuer -ext subjectAltName
C
}
cmds_2() { cat <<C
dig @\$LAB_NET.5 $A +noall +answer
dig @\$LAB_NET.6 $A +noall +answer
sleep 3; dig @\$LAB_NET.5 $A +noall +answer
dig $A +noall +answer
C
}
cmds_3() { cat <<C
curl -sS https://$A/healthz
$SC -showcerts </dev/null 2>/dev/null | grep -c "BEGIN CERT"
$SC -CAfile /certs/ca.pem </dev/null 2>&1 | grep -E "verify error|Verify return"
openssl verify -CAfile /certs/ca.pem /certs/leaf.pem
openssl verify -CAfile /certs/ca.pem -untrusted /certs/int.pem /certs/leaf.pem
C
}
cmds_4() { cat <<C
curl -sS https://$A/healthz
$SC </dev/null 2>/dev/null | openssl x509 -noout -ext subjectAltName
$SC -CAfile /certs/ca.pem </dev/null 2>&1 | grep -E "Verify return" | head -1
$SC -CAfile /certs/ca.pem -verify_hostname $A </dev/null 2>&1 | grep -E "Verify return" | head -1
C
}
cmds_5() { cat <<C
curl -sS https://$A/healthz
$SC </dev/null 2>/dev/null | openssl x509 -noout -dates
$SC -CAfile /certs/ca.pem </dev/null 2>&1 | grep -E "verify error|Verify return"
$SC </dev/null 2>/dev/null | openssl x509 -noout -checkend 0
curl -sk https://$A/healthz
C
}
cmds_6() { cat <<C
$PRE
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://$A/api/data -H 'Content-Type: application/json' -d '{}'
curl -s -X POST https://$A/api/data -H 'Content-Type: application/json' -H 'Cookie: session=s3cr3t' -d '{}'
C
}
cmds_7() { cat <<C
$PRE
C
}
cmds_8() { cat <<C
curl -si https://$A/login | tr -d '\\r' | grep -iE "^HTTP|set-cookie|location"
curl -si -X POST https://$A/api/data -H 'Origin: https://app.frontlab.test' -H 'Content-Type: application/json' -d '{}' | tr -d '\\r' | grep -iE "^HTTP|access-control|^\\{"
curl -s -X POST https://$A/api/data -H 'Origin: https://app.frontlab.test' -H 'Content-Type: application/json' -H 'Cookie: session=s3cr3t' -d '{}'
C
}

# --- o que validar no navegador (http://localhost:3000) ---
browser_1() { cat <<'B'
Abra https://api.requestlab.test/ direto na barra.
  Esperado: cadeado válido (emissor RequestLab Intermediate CA) e a página do impostor,
  "Você não está falando com quem pensa que está".
O impostor imita a API: /login redireciona para o front, mas /healthz se identifica com
  "server":"decoy" e /api/data devolve {"ok":true,"scenario":"decoy",...} em vez do 401 sem cookie.
B
}
browser_2() { cat <<'B'
Mesmo sintoma do cenário 1 (cache do resolver ainda aponta para o decoy):
  https://api.requestlab.test/ -> cadeado válido e a página do impostor.
  (O Chromium também guarda DNS por ~1 min: se não mudar, abra uma aba nova.)
B
}
browser_3() { cat <<'B'
Abra https://api.requestlab.test/healthz direto na barra.
  Esperado: ERR_CERT_AUTHORITY_INVALID.
Depois abra https://app.frontlab.test (o front continua abrindo, com cadeado).
B
}
browser_4() { cat <<'B'
Abra https://api.requestlab.test/healthz direto na barra.
  Esperado: ERR_CERT_COMMON_NAME_INVALID.
B
}
browser_5() { cat <<'B'
Abra https://api.requestlab.test/healthz direto na barra.
  Esperado: ERR_CERT_DATE_INVALID.
B
}
browser_6() { cat <<'B'
Em https://app.frontlab.test: "1. Entrar (SSO)" e depois "2. Carregar dados", com o DevTools aberto.
  Esperado: Console com erro de CORS/preflight; aba Network com OPTIONS 403 e NENHUM POST.
B
}
browser_7() { cat <<'B'
Em https://app.frontlab.test: "1. Entrar (SSO)" e depois "2. Carregar dados", com o DevTools aberto.
  Esperado: erro de wildcard '*' com credenciais no Console.
B
}
browser_8() { cat <<'B'
Em https://app.frontlab.test: "1. Entrar (SSO)" e depois "2. Carregar dados", com o DevTools aberto.
  Esperado: POST com 401; aba Network > Cookies da requisição mostra o cookie filtrado
  com o motivo (SameSite). Se o motivo NÃO aparecer, anote: o cenário 8 precisa de outra evidência.
B
}

# ---------------------------------------------------------------------------
capture() {  # capture N: roda os comandos e grava guide/expected/0N.txt
  local n=$1 file="$OUT/0$1.txt" cmd rc out
  : > "$file"
  while IFS= read -r cmd; do
    [ -n "$cmd" ] || continue
    out=$(cl bash -c "$cmd" 2>&1); rc=$?
    { printf '$ %s\n' "$cmd"; [ -n "$out" ] && printf '%s\n' "$out"; printf '(saída: %s)\n\n' "$rc"; } >> "$file"
  done < <("cmds_$n")
}

ask() {  # devolve: c (continua), r (refazer), q (sair)
  local a
  while :; do
    read -r -p "  [Enter] validado, continuar · [r] refazer captura · [q] sair: " a || { echo q; return; }
    case "$a" in ""|c) echo c; return ;; r) echo r; return ;; q) echo q; return ;; esac
  done
}

for n in 1 2 3 4 5 6 7 8; do
  [ -z "$ONLY" ] || [ "$n" = "$ONLY" ] || continue
  [ "$n" -ge "$FROM" ] || continue

  echo; echo "================ cenário $n ================"
  cl lab break "$n" || { echo "lab break $n falhou"; exit 1; }
  while :; do
    capture "$n"
    echo; echo "--- guide/expected/0$n.txt ---"; cat "$OUT/0$n.txt"
    [ "$PAUSE" = 1 ] || break
    echo "--- valide no navegador (http://localhost:3000), cenário $n AINDA ATIVO ---"
    "browser_$n"
    r=$(ask)
    case "$r" in c) break ;; q) echo "saindo."; exit 0 ;; esac
  done

  cl lab fix "$n" >/dev/null
  cl lab check >/dev/null && echo "fix $n: lab check verde" || { echo "ATENÇÃO: lab check falhou após lab fix $n"; exit 1; }
done

echo; echo "pronto. Arquivos em $OUT/. Revise e faça: git add -A && git commit -m 'etapa 8: cenários validados' && git tag etapa-8"
