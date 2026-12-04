FROM node:24.22-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS frontend

WORKDIR /src/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY frontend ./
RUN --mount=type=cache,target=/root/.npm npm run build

FROM rust:1.100-trixie@sha256:e84068000361bf3d4a5ba2b7647f62893528b1eb9f847d7a23b493f5ce8ea254 AS chef

WORKDIR /src

# cook and build share this toolchain; the recipe does not carry it.
COPY backend/rust-toolchain.toml ./
RUN cargo install cargo-chef --version 0.1.78 --locked

FROM chef AS planner

COPY backend ./
RUN cargo chef prepare --recipe-path recipe.json

FROM chef AS build

COPY --from=planner /src/recipe.json ./
RUN cargo chef cook --release --locked --bin sozvon-hub-app --recipe-path recipe.json

COPY backend ./
# Changes on every commit and lands in the CI layer cache: keep target out of it.
RUN cargo build --release --locked --bin sozvon-hub-app \
 && cp target/release/sozvon-hub-app /out-sozvon-hub-app \
 && rm -rf target

FROM debian:13-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0

RUN apt-get update \
 && apt-get upgrade -y \
 && apt-get install -y --no-install-recommends ca-certificates wget \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd -r app && useradd -r -g app -u 10001 -d /app -s /sbin/nologin app

WORKDIR /app

COPY --from=build /out-sozvon-hub-app /app/sozvon-hub-app
COPY --from=frontend /src/frontend/dist /app/web

# SQLite database, TURN secret and transient uploads. Mounted as a volume.
RUN mkdir -p /app/data && chown app:app /app/data

ENV APP_ADDR=:8080
ENV APP_WEB_DIR=/app/web

EXPOSE 8080

USER app:app

CMD ["/app/sozvon-hub-app"]
