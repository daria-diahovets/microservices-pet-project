FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY api-gateway/package.json api-gateway/
RUN npm ci --workspace=@pet/common --workspace=api-gateway --include-workspace-root
COPY libs/common libs/common
COPY api-gateway api-gateway
RUN npm run build -w @pet/common && npm run build -w api-gateway

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY api-gateway/package.json api-gateway/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=api-gateway
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/api-gateway/dist api-gateway/dist
WORKDIR /app/api-gateway
EXPOSE 3000
CMD ["node", "dist/main.js"]
