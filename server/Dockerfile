# The Plumo server for any host that runs containers. Set the secrets in the host's settings, never here.
FROM node:22-alpine
WORKDIR /app
COPY package.json coach-server.js ./
USER node
EXPOSE 8787
CMD ["node", "coach-server.js"]
