FROM alpine:3.24

RUN apk add --no-cache bash bind-tools openssl curl

COPY lab /usr/local/bin/lab
COPY lab-selftest /usr/local/bin/lab-selftest
COPY entrypoint.sh /opt/lab/client/entrypoint.sh

RUN chmod +x /usr/local/bin/lab /usr/local/bin/lab-selftest /opt/lab/client/entrypoint.sh

ENV CURL_CA_BUNDLE=/certs/ca.pem SSL_CERT_FILE=/certs/ca.pem

WORKDIR /root

ENTRYPOINT ["/opt/lab/client/entrypoint.sh"]