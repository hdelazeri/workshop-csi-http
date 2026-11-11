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

  # Sem SNI (ou com um nome desconhecido): certificado default.invalid. Bônus de SNI.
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
  }
}