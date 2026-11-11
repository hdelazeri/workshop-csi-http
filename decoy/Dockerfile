FROM nginx:1-alpine

COPY nginx.conf /etc/nginx/nginx.conf
COPY index.html /opt/lab/decoy/index.html

CMD ["nginx", "-g", "daemon off;"]