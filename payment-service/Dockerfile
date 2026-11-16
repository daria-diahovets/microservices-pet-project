FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY payment-service/package.json payment-service/
RUN npm ci --workspace=@pet/common --workspace=payment-service --include-workspace-root
COPY libs/common libs/common
COPY payment-service payment-service
RUN npm run build -w @pet/common && npm run build -w payment-service

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY payment-service/package.json payment-service/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=payment-service
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/payment-service/dist payment-service/dist
WORKDIR /app/payment-service
EXPOSE 3006
CMD ["node", "dist/main.js"]
