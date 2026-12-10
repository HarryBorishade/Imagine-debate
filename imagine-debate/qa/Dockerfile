FROM node:22-bookworm-slim AS app
WORKDIR /app
COPY backend/package*.json backend/
COPY frontend/package*.json frontend/
RUN npm ci --prefix backend --no-audit --no-fund && npm ci --prefix frontend --no-audit --no-fund
COPY backend/src backend/src
COPY backend/tsconfig.json backend/
COPY backend/tests backend/tests
COPY frontend frontend
COPY supabase/functions supabase/functions
COPY qa qa
RUN npm run build --prefix backend
ENV NEXT_TELEMETRY_DISABLED=1
CMD ["node","backend/dist/socketServer.js"]
