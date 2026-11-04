FROM alpine:3.24

RUN apk add --no-cache openssl

COPY entrypoint.sh gen-certs.sh /opt/lab/pki/

RUN chmod +x /opt/lab/pki/*.sh

ENTRYPOINT ["/opt/lab/pki/entrypoint.sh"]