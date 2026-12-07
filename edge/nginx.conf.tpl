user nginx;
worker_processes 1;
pid /run/lab/nginx.pid;
error_log /dev/stderr notice;
events { worker_connections 256; }

http {
  access_log /dev/stdout;
  include /etc/nginx/mime.types;
  client_body_temp_path /run/lab/tmp/body;
  proxy_temp_path       /run/lab/tmp/proxy;

  # Cada requisição abre uma conexão nova e faz um handshake completo. Sem isso, o navegador
  # reaproveita a conexão (keep-alive) e a retomada de sessão TLS: o worker antigo segue
  # servindo o certificado anterior depois do reload e o "lab break" não aparece no navegador.
  keepalive_timeout 0;
  ssl_session_tickets off;
  ssl_session_cache off;

  # Sem SNI (ou com um nome desconhecido): certificado default.invalid (conferido pelo lab-selftest).
  server {
    listen 443 ssl default_server;
    listen 80 default_server;
    server_name _;
    ssl_certificate     /certs/default.pem;
    ssl_certificate_key /certs/default-key.pem;
    return 421;
  }

  # API. O certificado vem de um arquivo que os cenários 3, 4 e 5 trocam.
  # Nada de CORS aqui: toda a política mora no app.
  server {
    listen 443 ssl;
    listen 80;
    server_name api.requestlab.test;
    include /run/lab/api-cert.conf;
    # sem isto, o 404 do ícone polui o Console durante a investigação
    location = /favicon.ico { return 204; }
    location / {
      proxy_pass http://@APP_IP@:3000;
      proxy_set_header Host $host;
      proxy_set_header X-Forwarded-For $remote_addr;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
  }

  # Front: outra origem e outro site, de propósito. Certificado sempre saudável.
  server {
    listen 443 ssl;
    listen 80;
    server_name app.frontlab.test;
    ssl_certificate     /certs/fullchain.pem;
    ssl_certificate_key /certs/leaf-key.pem;
    root /opt/lab/edge/front;
    index index.html;
    # sem isto, o 404 do ícone polui o Console durante a investigação
    location = /favicon.ico { return 204; }
  }
}