FROM lscr.io/linuxserver/chromium:latest

RUN (command -v apk >/dev/null && apk add --no-cache nss-tools) \
 || (apt-get update && apt-get install -y --no-install-recommends libnss3-tools && rm -rf /var/lib/apt/lists/*)

COPY trust-lab-ca.sh /custom-cont-init.d/10-trust-lab-ca.sh

RUN chmod +x /custom-cont-init.d/10-trust-lab-ca.sh

# usa o resolvedor do sistema (o DNS do laboratório) e nunca DoH
RUN mkdir -p /etc/chromium/policies/managed
COPY policies.json /etc/chromium/policies/managed/lab.json
