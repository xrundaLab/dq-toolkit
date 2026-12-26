FROM node:24-bookworm-slim
WORKDIR /app
ENV HOST=0.0.0.0 PORT=3000 NODE_ENV=production
# 零运行时依赖，无需 npm install；所有前端资源（Three.js、图片、字体回退）均随镜像分发，不依赖海外 CDN。
COPY --chown=node:node package.json server.mjs index.html ./
COPY --chown=node:node css ./css
COPY --chown=node:node data ./data
COPY --chown=node:node js ./js
COPY --chown=node:node assets ./assets
COPY --chown=node:node vendor ./vendor
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>r.json()).then(v=>process.exit(v.ok&&v.ready?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.mjs"]
