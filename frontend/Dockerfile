# La app: se construye con Node y se sirve con nginx, que además deriva la API y el admin a Django.
# El contexto del build es la raíz del repo, porque el contenido empaquetado vive en backend/content/seeds.

FROM node:22-alpine AS build
WORKDIR /repo/frontend
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
RUN npm ci
COPY frontend/ ./
COPY backend/content/seeds/ /repo/backend/content/seeds/
# El dominio público, para las direcciones completas de los enlaces compartidos y el sitemap (src/publicOrigin.ts).
ARG POLIGLOTA_PUBLIC_ORIGIN=""
RUN POLIGLOTA_PUBLIC_ORIGIN="$POLIGLOTA_PUBLIC_ORIGIN" npm run build

# nginx sin root: escucha en el 8080.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
