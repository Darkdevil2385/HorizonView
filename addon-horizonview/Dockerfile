FROM ghcr.io/home-assistant/base:3.22
WORKDIR /app
RUN apk add --no-cache nodejs
# Die App ist fertig gebaut (npm run addon), hier wird nichts mehr übersetzt
COPY app ./
COPY run.sh /
# Zeilenenden von Windows entfernen
RUN sed -i 's/\r$//' /run.sh && chmod a+x /run.sh
ENV PORT=8099 NODE_ENV=production DATA_DIR=/data SHARE_DIR=/share/horizon OPENSSL_CONF=/dev/null
CMD [ "/run.sh" ]
