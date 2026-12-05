.PHONY: install test lint run docker-build docker-run k8s-deploy k8s-delete verify

PYTHON ?= python3
APP_MODULE ?= app.main:app
IMAGE_NAME ?= kubesentry-api
IMAGE_TAG ?= local

install:
	$(PYTHON) -m pip install --upgrade pip
	$(PYTHON) -m pip install -r app/requirements.txt -r agent/requirements.txt

test:
	$(PYTHON) -m pytest app/tests agent/tests -v --cov=app --cov=agent --cov-report=term-missing

lint:
	$(PYTHON) -m ruff check app agent

run:
	$(PYTHON) -m uvicorn $(APP_MODULE) --host 0.0.0.0 --port 8000 --reload

docker-build:
	docker build -f docker/Dockerfile -t $(IMAGE_NAME):$(IMAGE_TAG) .

docker-run:
	docker compose -f docker/docker-compose.yml up --build

k8s-deploy:
	./scripts/deploy-local.sh

k8s-delete:
	./scripts/cleanup.sh

verify:
	./scripts/verify.sh
