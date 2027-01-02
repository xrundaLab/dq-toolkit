FROM node:24-bookworm-slim

ENV NODE_ENV=production \
    PORT=3030 \
    ATLAS_HOST=0.0.0.0 \
    ATLAS_DB=/data/partner-atlas.sqlite

WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --chown=node:node server.mjs backup.mjs ./
COPY --chown=node:node public ./public
RUN mkdir -p /data && chown node:node /data /app
USER node

EXPOSE 3030
HEALTHCHECK --interval=30s --timeout=4s --start-period=15s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:3030/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.mjs"]
