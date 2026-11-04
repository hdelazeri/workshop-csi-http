#!/bin/sh

# Gera a PKI do laboratório
# Uso: gen-certs.sh <pasta de saída>

set -eu

OUT="${1:-./certs}"; mkdir -p "$OUT"; cd "$OUT"

# --- Root CA ---
openssl genrsa -out ca-key.pem 4096 2>/dev/null
openssl req -x509 -new -key ca-key.pem -sha256 -days 3650 \
  -subj "/O=RequestLab/CN=RequestLab Root CA" -out ca.pem \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,keyCertSign,cRLSign"

# --- Intermediate CA ---
openssl genrsa -out int-key.pem 4096 2>/dev/null
openssl req -new -key int-key.pem -subj "/O=RequestLab/CN=RequestLab Intermediate CA" -out int.csr
printf 'basicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\n' > int.ext
openssl x509 -req -in int.csr -CA ca.pem -CAkey ca-key.pem -CAcreateserial \
  -sha256 -days 3650 -extfile int.ext -out int.pem 2>/dev/null

# --- folha emitida pela intermediária: leaf <nome> <CN> <SAN> <dias> ---
leaf () {
  openssl genrsa -out "$1-key.pem" 2048 2>/dev/null
  openssl req -new -key "$1-key.pem" -subj "/CN=$2" -out "$1.csr"
  printf 'basicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=%s\n' "$3" > "$1.ext"
  openssl x509 -req -in "$1.csr" -CA int.pem -CAkey int-key.pem -CAcreateserial \
    -sha256 -days "$4" -extfile "$1.ext" -out "$1.pem" 2>/dev/null
  cat "$1.pem" int.pem > "$1-fullchain.pem"
}

leaf leaf      api.requestlab.test "DNS:api.requestlab.test,DNS:app.frontlab.test" 397
leaf wronghost api.internal.local  "DNS:api.internal.local"                         397

# --- folha vencida, com janela explícita no passado (sem depender de faketime) ---
mkdir -p ca-db/newcerts; : > ca-db/index.txt; echo 1000 > ca-db/serial
cat > ca-db/ca.cnf <<CNF
[ca]
default_ca = d
[d]
database = ./ca-db/index.txt
new_certs_dir = ./ca-db/newcerts
serial = ./ca-db/serial
default_md = sha256
policy = p
unique_subject = no
[p]
commonName = supplied
CNF
now=$(date +%s)

# janela no passado, relativa a hoje; se o "date" não aceitar -d @ts, cai em datas fixas
start=$(date -u -d "@$((now - 400*86400))" +%Y%m%d%H%M%SZ 2>/dev/null) || start=20240101000000Z
end=$(date -u -d "@$((now - 370*86400))" +%Y%m%d%H%M%SZ 2>/dev/null) || end=20240201000000Z

openssl ca -batch -notext -config ca-db/ca.cnf -cert int.pem -keyfile int-key.pem \
  -in leaf.csr -extfile leaf.ext -startdate "$start" -enddate "$end" -out expired.pem 2>/dev/null
cat expired.pem int.pem > expired-fullchain.pem

# --- decoy: autoassinado, com o mesmo nome ---
openssl req -x509 -new -nodes -newkey rsa:2048 -days 825 \
  -subj "/CN=api.requestlab.test" -addext "subjectAltName=DNS:api.requestlab.test" \
  -keyout decoy-key.pem -out decoy.pem 2>/dev/null

# certificado "default" (servidor sem SNI casando): usado no bônus de SNI
openssl req -x509 -new -nodes -newkey rsa:2048 -days 825 -subj "/CN=default.invalid" \
  -keyout default-key.pem -out default.pem 2>/dev/null

cp leaf-fullchain.pem fullchain.pem

rm -rf *.csr *.ext *.srl ca-db ca-key.pem int-key.pem   # as chaves da CA não são mais necessárias

chmod 644 *.pem   # chaves de laboratório: legíveis por qualquer serviço

ls