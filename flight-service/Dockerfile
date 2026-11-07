FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY flight-service/package.json flight-service/
RUN npm ci --workspace=@pet/common --workspace=flight-service --include-workspace-root
COPY libs/common libs/common
COPY flight-service flight-service
RUN npm run build -w @pet/common && npm run build -w flight-service

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY flight-service/package.json flight-service/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=flight-service
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/flight-service/dist flight-service/dist
WORKDIR /app/flight-service
EXPOSE 3002
CMD ["node", "dist/main.js"]
