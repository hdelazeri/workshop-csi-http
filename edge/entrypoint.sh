#!/bin/sh

. /opt/lab/lib/watch.sh

NET="${LAB_NET:-172.28.0}"

mkdir -p "/run/lab/tmp"
rm -f "/run/lab/nginx.pid"

apply() {
  case "$1" in
    chain)   crt=leaf.pem;                kf=leaf-key.pem ;;        # cenário 3: só a folha
    host)    crt=wronghost-fullchain.pem; kf=wronghost-key.pem ;;   # cenário 4: SAN de outro nome
    expired) crt=expired-fullchain.pem;   kf=leaf-key.pem ;;        # cenário 5: vencido
    *)       crt=fullchain.pem;           kf=leaf-key.pem ;;
  esac

  printf 'ssl_certificate /certs/%s;\nssl_certificate_key /certs/%s;\n' "$crt" "$kf" > "/run/lab/api-cert.conf"

  if [ -f "/run/lab/nginx.pid" ]; then
    nginx -c "/run/lab/nginx.conf" -s reload
    wait_applied "$crt"
  fi

  return 0
}

wait_applied() {
  want=$(openssl x509 -in "/certs/$1" -noout -fingerprint -sha256)
  hits=0; tries=0

  while [ "$tries" -lt 50 ] && [ "$hits" -lt 5 ]; do
    got=$(echo | openssl s_client -connect 127.0.0.1:443 -servername api.requestlab.test 2>/dev/null \
          | openssl x509 -noout -fingerprint -sha256 2>/dev/null)

    if [ "$got" = "$want" ]; then
        hits=$((hits+1))
    else
        hits=0
    fi

    tries=$((tries+1))

    sleep 0.1
  done
}

apply ok

sed "s|@APP_IP@|$NET.20|g" /opt/lab/edge/nginx.conf.tpl > "/run/lab/nginx.conf"

nginx -c "/run/lab/nginx.conf" -g 'daemon off;' &

sleep 1

watch tls.mode edge apply