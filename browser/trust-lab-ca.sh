#!/bin/sh
for i in $(seq 1 60); do [ -f /certs/ca.pem ] && break; sleep 1; done

[ -f /certs/ca.pem ] || { echo "trust-lab-ca: /certs/ca.pem não apareceu"; exit 0; }

DB=/config/.pki/nssdb

mkdir -p "$DB"; : > /tmp/empty-pw

[ -f "$DB/cert9.db" ] || certutil -N -d "sql:$DB" -f /tmp/empty-pw

certutil -D -d "sql:$DB" -n requestlab 2>/dev/null || true
certutil -A -d "sql:$DB" -n requestlab -t "C,," -i /certs/ca.pem -f /tmp/empty-pw

chown -R abc:abc /config/.pki 2>/dev/null || true

echo "trust-lab-ca: CA do RequestLab instalada em $DB"