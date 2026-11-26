# Makefile for Collaborative Study Platform (C-S-P)

.PHONY: all build-backend build-frontend run-backend run-frontend

all: build-backend build-frontend

build-backend:
	@echo "Building Go backend..."
	cd Backend && go build -o bin/server main.go

build-frontend:
	@echo "Building React frontend..."
	cd Frontend && npm install && npm run build

run-backend:
	cd Backend && go run main.go

run-frontend:
	cd Frontend && npm start
