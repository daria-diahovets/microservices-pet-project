FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY notification-service/package.json notification-service/
RUN npm ci --workspace=@pet/common --workspace=notification-service --include-workspace-root
COPY libs/common libs/common
COPY notification-service notification-service
RUN npm run build -w @pet/common && npm run build -w notification-service

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY notification-service/package.json notification-service/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=notification-service
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/notification-service/dist notification-service/dist
WORKDIR /app/notification-service
EXPOSE 3007
CMD ["node", "dist/main.js"]
