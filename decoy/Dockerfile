FROM nginx:1.31.10-alpine3.24

COPY nginx.conf /etc/nginx/nginx.conf
COPY index.html /opt/lab/decoy/index.html

CMD ["nginx", "-g", "daemon off;"]