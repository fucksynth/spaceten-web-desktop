# build in a full rust image, run in a small one
FROM rust:1-slim AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock* ./
COPY src ./src
RUN cargo build --release

FROM debian:bookworm-slim
COPY --from=build /src/target/release/spaceten-stickers /usr/local/bin/spaceten-stickers
ENV STICKERS_ADDR=0.0.0.0:80 STICKERS_DATA=/data
EXPOSE 80
CMD ["spaceten-stickers"]
