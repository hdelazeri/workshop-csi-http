#!/bin/sh
cat > /root/.bashrc <<'RC'
PS1='\[\e[1;36m\]lab\[\e[0m\]:\w\$ '
echo
echo "  RequestLab: terminal do laboratório"
echo "  comandos: lab check | lab status | lab break N | lab fix N | lab reset"
echo
RC
exec sleep infinity