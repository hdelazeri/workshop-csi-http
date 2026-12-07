FROM alpine:3.24

# Chromium, tela virtual (Xvnc), gerenciador de janelas e acesso pela web (noVNC)
RUN apk add --no-cache chromium tigervnc openbox novnc websockify nss-tools font-dejavu tzdata tini

RUN adduser -D -u 1000 lab && mkdir -m 1777 /tmp/.X11-unix

# usa o resolvedor do sistema (o DNS do laboratório), nunca DoH, e aceita o cookie entre sites
RUN mkdir -p /etc/chromium/policies/managed
COPY policies.json /etc/chromium/policies/managed/lab.json

COPY index.html /usr/share/novnc/index.html
COPY entrypoint.sh trust-lab-ca.sh /opt/lab/browser/
RUN chmod +x /opt/lab/browser/*.sh

USER lab
EXPOSE 3000
ENTRYPOINT ["/sbin/tini", "--", "/opt/lab/browser/entrypoint.sh"]
