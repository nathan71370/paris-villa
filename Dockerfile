# syntax=docker/dockerfile:1
#
# Image unique Paris Villa : le backend Node + Socket.io sert AUSSI le frontend
# (SPA statique) sur le meme port -> une seule origine, ideal derriere un tunnel.

# ---- Etape 1 : build du frontend en SPA statique ----
FROM node:22-alpine AS frontend-build
WORKDIR /app
# Cache des deps : on copie d'abord les manifestes.
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci
# Le frontend importe les types partages via l'alias $shared -> ../shared.
COPY shared ./shared
COPY frontend ./frontend
RUN cd frontend && npm run build   # -> frontend/build (index.html + _app)

# ---- Etape 2 : runtime (backend + service du SPA) ----
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Deps backend (tsx est en dependencies -> installe meme en prod).
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci
# Code backend + types partages (importes via ../../shared).
COPY shared ./shared
COPY backend ./backend
# SPA builde -> servi par sirv depuis STATIC_DIR.
COPY --from=frontend-build /app/frontend/build ./public

ENV BACKEND_PORT=3000
ENV STATIC_DIR=/app/public
EXPOSE 3000
CMD ["npm", "--prefix", "backend", "run", "start"]
