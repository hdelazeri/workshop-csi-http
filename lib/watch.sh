#!/bin/sh

STATE="${STATE:-/state}"
mkdir -p "$STATE/applied"


watch() {
  _key=$1; _svc=$2; _fn=$3; _last=""
  while :; do
    _cur=$(cat "$STATE/$_key" 2>/dev/null || echo "ok 0")

    if [ "$_cur" != "$_last" ]; then
      "$_fn" "${_cur%% *}"
      _last=$_cur
      printf '%s' "$_cur" > "$STATE/applied/$_svc.$_key.tmp"
      mv "$STATE/applied/$_svc.$_key.tmp" "$STATE/applied/$_svc.$_key"
    fi
    
    sleep 0.5
  done
}