#!/bin/sh

CERTS="${CERTS:-/certs}"

if [ -f "$CERTS/ca.pem" ]; then echo "pki: certificados já existem em $CERTS"; exit 0; fi

sh /opt/lab/pki/gen-certs.sh "$CERTS" && echo "pki: certificados gerados em $CERTS"