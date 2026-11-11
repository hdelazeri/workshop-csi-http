#!/bin/sh

. /opt/lab/lib/watch.sh

NET="${LAB_NET:-172.28.0}"
EDGE_IP="$NET.10"
DECOY_IP="$NET.99"

mkdir -p "/run/lab"
rm -f "/run/lab/dnsmasq.pid"

render() {
  case "$1" in
    hijack) 
      api_ip=$DECOY_IP 
      ;; 
    *)
      api_ip=$EDGE_IP 
      ;;
  esac

  printf '%s api.requestlab.test\n%s app.frontlab.test\n' "$api_ip" "$EDGE_IP" > "/run/lab/zone.hosts.tmp"

  mv "/run/lab/zone.hosts.tmp" "/run/lab/zone.hosts"

  # SIGHUP faz o dnsmasq reler o addn-hosts (mas NÃO relê o dnsmasq.conf)
  [ -f "/run/lab/dnsmasq.pid" ] && kill -HUP "$(cat "/run/lab/dnsmasq.pid")"

  return 0
}

render ok

envsubst < /run/lab/dnsmasq.conf.tmpl > /run/lab/dnsmasq.conf

dnsmasq --keep-in-foreground --conf-file="/run/lab/dnsmasq.conf" &

sleep 1

watch dns.zone dns-auth render