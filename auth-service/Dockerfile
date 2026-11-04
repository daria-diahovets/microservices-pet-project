FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY auth-service/package.json auth-service/
RUN npm ci --workspace=@pet/common --workspace=auth-service --include-workspace-root
COPY libs/common libs/common
COPY auth-service auth-service
RUN npm run build -w @pet/common && npm run build -w auth-service

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY auth-service/package.json auth-service/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=auth-service
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/auth-service/dist auth-service/dist
WORKDIR /app/auth-service
EXPOSE 3001
CMD ["node", "dist/main.js"]
