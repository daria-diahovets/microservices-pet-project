FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY search-service/package.json search-service/
RUN npm ci --workspace=@pet/common --workspace=search-service --include-workspace-root
COPY libs/common libs/common
COPY search-service search-service
RUN npm run build -w @pet/common && npm run build -w search-service

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY search-service/package.json search-service/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=search-service
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/search-service/dist search-service/dist
WORKDIR /app/search-service
EXPOSE 3004
CMD ["node", "dist/main.js"]
