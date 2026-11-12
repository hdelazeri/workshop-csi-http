#!/bin/sh

. /opt/lab/lib/watch.sh

NET="${LAB_NET:-172.28.0}"


mkdir -p "/run/lab"
rm -f "/run/lab/dnsmasq.pid"

flush() {
  [ -f "/run/lab/dnsmasq.pid" ] && kill -HUP "$(cat "/run/lab/dnsmasq.pid")"

  return 0
}

AUTH_IP="$NET.6" envsubst < /run/lab/dnsmasq.conf.tmpl > /run/lab/dnsmasq.conf

dnsmasq --keep-in-foreground --conf-file="/run/lab/dnsmasq.conf" &
sleep 1

watch dns.flush dns-resolver flush