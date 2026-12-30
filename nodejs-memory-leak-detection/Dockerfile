FROM node:20-alpine
WORKDIR /app
COPY . .
# a small heap makes the leak show up in minutes instead of hours
ENV NODE_OPTIONS="--max-old-space-size=128"
EXPOSE 3000 9229
# --inspect lets you attach Chrome DevTools and take heap snapshots
CMD ["node", "--inspect=0.0.0.0:9229", "leaky/app.js"]
