FROM node:24-bookworm-slim
WORKDIR /app
ENV HOST=0.0.0.0 PORT=3000 NODE_ENV=production DATA_DIR=/data
RUN mkdir -p /data && chown node:node /data
COPY --chown=node:node package.json server.js game.js backup.js rules.js assets-loader.js showcase.js media.js placements.js cinema.js permissions.js LUCIDE-LICENSE ./
COPY --chown=node:node web ./web
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>r.json()).then(v=>process.exit(v.ok&&v.ready?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
