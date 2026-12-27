FROM nginx:alpine

# Copying the whole context makes the build context size the thing you feel
# on every build. With the .dockerignore in this folder, what Docker sends is
# a few KB instead of the ~150 MB a fresh clone plus `npm install` produces.
COPY . /usr/share/nginx/html

EXPOSE 80
