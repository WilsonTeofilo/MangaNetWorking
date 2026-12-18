FROM golang:1.27-alpine AS gosu-builder
RUN apk add --no-cache git && git clone --branch 1.20 --depth 1 https://github.com/tianon/gosu.git /src \
    && test "$(git -C /src rev-parse HEAD)" = 29b939aa5bd4dc588af765b8248f6e39150d2565 \
    && cd /src && CGO_ENABLED=0 go build -trimpath -o /out/gosu .

FROM node:22-alpine AS yaml-builder
RUN npm install --ignore-scripts --no-audit --no-fund --prefix /out js-yaml@3.15.2

FROM golang:1.27-alpine AS tools-builder
RUN apk add --no-cache git && git clone --branch 100.20.1 --depth 1 https://github.com/mongodb/mongo-tools.git /src \
    && test "$(git -C /src rev-parse HEAD)" = 99fd6bc7140e31e0287a9b4ef7e03194d834c7f0
WORKDIR /src
RUN go get golang.org/x/net@v0.62.0 \
    && for tool in bsondump mongodump mongoexport mongofiles mongoimport mongorestore mongostat mongotop; do \
        CGO_ENABLED=0 go build -mod=mod -trimpath -o "/out/$tool" "./$tool/main" || exit 1; \
    done

FROM mongo:7.0
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
COPY --from=gosu-builder /out/gosu /usr/local/bin/gosu
COPY --from=tools-builder /out/ /usr/bin/
COPY --from=yaml-builder /out/node_modules/js-yaml/dist/js-yaml.js /opt/js-yaml/dist/js-yaml.js
COPY --from=yaml-builder /out/node_modules/js-yaml/package.json /opt/js-yaml/package.json
RUN gosu --version && gosu mongodb true && mongodump --version && mongorestore --version
