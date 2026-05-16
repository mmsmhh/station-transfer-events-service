.PHONY: install run dev test build migrate openapi lint format docker-up docker-down docker-test docker-logs

install:
	npm ci

run:
	npm run start:prod

dev:
	npm run start:dev

test:
	npm test

build:
	npm run build

migrate:
	npm run migration:run

openapi:
	npm run openapi:export

lint:
	npm run lint

format:
	npm run format

docker-up:
	docker compose up --build

docker-down:
	docker compose down -v

docker-test:
	docker compose run --rm test

docker-logs:
	docker compose logs -f app
