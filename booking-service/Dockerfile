FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY libs/common/package.json libs/common/
COPY booking-service/package.json booking-service/
RUN npm ci --workspace=@pet/common --workspace=booking-service --include-workspace-root
COPY libs/common libs/common
COPY booking-service booking-service
RUN npm run build -w @pet/common && npm run build -w booking-service

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY libs/common/package.json libs/common/
COPY booking-service/package.json booking-service/
RUN npm ci --omit=dev --workspace=@pet/common --workspace=booking-service
COPY --from=build /app/libs/common/dist libs/common/dist
COPY --from=build /app/booking-service/dist booking-service/dist
WORKDIR /app/booking-service
EXPOSE 3005
CMD ["node", "dist/main.js"]
