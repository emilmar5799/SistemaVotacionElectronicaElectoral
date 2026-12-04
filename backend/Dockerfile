# Build stage
FROM golang:1.26 AS builder
WORKDIR /app

# Cache dependencies
COPY backend/go.mod backend/go.sum ./
RUN go mod download

COPY backend/ .
RUN CGO_ENABLED=0 go build -o /app/voting-backend .

# Runtime stage
FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=builder /app/voting-backend /app/voting-backend

EXPOSE 9090
ENTRYPOINT ["/app/voting-backend"]
