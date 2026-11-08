FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY inventory-service/package.json inventory-service/
RUN npm ci --workspace=@pet/common --workspace=inventory-service --include-workspace-root
COPY libs/common libs/common
COPY inventory-service inventory-service
RUN npm run build -w @pet/common && npm run build -w inventory-service

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY inventory-service/package.json inventory-service/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=inventory-service
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/inventory-service/dist inventory-service/dist
WORKDIR /app/inventory-service
EXPOSE 3003
CMD ["node", "dist/main.js"]
