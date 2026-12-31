FROM node:22-alpine AS frontend
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
COPY server.py ./
COPY --from=frontend /app/dist ./dist
ENV FACTORYIQ_SERVE_WEB=1
EXPOSE 8000
CMD ["python", "server.py"]
