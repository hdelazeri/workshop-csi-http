FROM nginx:1.31.10-alpine3.24

RUN apk add --no-cache openssl

COPY --from=lib watch.sh /opt/lab/lib/watch.sh

COPY entrypoint.sh nginx.conf.tpl /opt/lab/edge/
COPY front/ /opt/lab/edge/front/

RUN chmod +x /opt/lab/edge/entrypoint.sh

ENTRYPOINT ["/opt/lab/edge/entrypoint.sh"]