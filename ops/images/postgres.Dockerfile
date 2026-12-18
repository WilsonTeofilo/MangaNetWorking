FROM golang:1.27-alpine AS gosu-builder
RUN apk add --no-cache git && git clone --branch 1.20 --depth 1 https://github.com/tianon/gosu.git /src \
    && test "$(git -C /src rev-parse HEAD)" = 29b939aa5bd4dc588af765b8248f6e39150d2565 \
    && cd /src && CGO_ENABLED=0 go build -trimpath -o /out/gosu .

FROM postgres:16-alpine
RUN apk upgrade --no-cache
COPY --from=gosu-builder /out/gosu /usr/local/bin/gosu
RUN gosu --version && gosu postgres true
