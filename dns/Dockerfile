FROM alpine:3.24

RUN apk add --no-cache dnsmasq gettext-envsubst

COPY --from=lib watch.sh /opt/lab/lib/watch.sh

# auth | resolver
ARG DNS_SERVICE
COPY ${DNS_SERVICE}.sh /opt/lab/dns/entrypoint.sh
COPY ${DNS_SERVICE}.dnsmasq.conf /run/lab/dnsmasq.conf.tmpl

RUN chmod +x /opt/lab/dns/entrypoint.sh

ENTRYPOINT ["/opt/lab/dns/entrypoint.sh"]