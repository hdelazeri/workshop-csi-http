#!/bin/sh
# Sobe a tela virtual, o noVNC (porta 3000) e o Chromium.
set -eu

/opt/lab/browser/trust-lab-ca.sh

# restos de uma execução anterior (docker compose restart)
rm -f /tmp/.X1-lock /tmp/.X11-unix/X1 "$HOME"/.config/chromium/Singleton*

# sem senha: o VNC só escuta dentro do container e o compose publica a 3000 em 127.0.0.1
Xvnc :1 -geometry 1600x900 -depth 24 -SecurityTypes None -localhost -rfbport 5900 &
export DISPLAY=:1
for i in $(seq 1 50); do [ -e /tmp/.X11-unix/X1 ] && break; sleep 0.2; done

openbox &

# reabre o Chromium se o participante fechar a janela
while :; do
  chromium --no-first-run --start-maximized --password-store=basic --hide-crash-restore-bubble "${START_URL:-about:blank}" || true
  sleep 1
done &

exec websockify --web /usr/share/novnc 3000 localhost:5900
