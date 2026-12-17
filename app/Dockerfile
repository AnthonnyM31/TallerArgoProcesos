FROM node:22-alpine

# define carpeta de trabajo del contenedor
WORKDIR /usr/src/app

COPY server.js ./server.js
COPY public ./public

# recibe version y color opcional al construir la imagen
ARG APP_VERSION=v1
ARG APP_COLOR=""
ENV APP_VERSION=${APP_VERSION}
ENV APP_COLOR=${APP_COLOR}
ENV PORT=8080

EXPOSE 8080

# inicia servidor web ligero en node
CMD ["node", "server.js"]
