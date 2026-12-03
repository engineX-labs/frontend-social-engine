# Front de Social Engine: se compila con Vite y se sirve con nginx.
# Las variables VITE_* se fijan al COMPILAR (no se leen al arrancar): pasalas con --build-arg.
#   docker build -t social-engine-front \
#     --build-arg VITE_CLERK_PUBLISHABLE_KEY=pk_... --build-arg VITE_API_URL=https://api.ejemplo.com .
#   docker run --rm -p 8080:80 social-engine-front
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

ARG VITE_CLERK_PUBLISHABLE_KEY
ARG VITE_API_URL
ARG VITE_MOCK_CHAT
ARG VITE_PUBLICACION_HABILITADA
ARG VITE_REGISTRO
ARG VITE_ALTA_CON_KEY
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY \
    VITE_API_URL=$VITE_API_URL \
    VITE_MOCK_CHAT=$VITE_MOCK_CHAT \
    VITE_PUBLICACION_HABILITADA=$VITE_PUBLICACION_HABILITADA \
    VITE_REGISTRO=$VITE_REGISTRO \
    VITE_ALTA_CON_KEY=$VITE_ALTA_CON_KEY
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
