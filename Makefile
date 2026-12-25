SHELL := /bin/bash

export GOTOOLCHAIN := local

# Each npm and wails command runs with Node 22 from nvm on PATH.
NODE := source "$$HOME/.nvm/nvm.sh" && nvm use 22 >/dev/null
TAGS := webkit2_41

.PHONY: deps build test check dev sample-library

deps:
	$(NODE) && cd frontend && npm ci

# The build must run first. It generates frontend/wailsjs/ and frontend/dist/.
build:
	$(NODE) && wails build -tags $(TAGS)

test: build
	$(NODE) && cd frontend && npm run test
	go test -tags $(TAGS) ./...

check: build
	$(NODE) && cd frontend && npm run check
	$(NODE) && cd frontend && npm run test
	go test -tags $(TAGS) ./...

dev:
	$(NODE) && wails dev -tags $(TAGS)

# The sample library for the performance checks. XDG_DATA_HOME must name a scratch folder.
sample-library:
	go run -tags $(TAGS) ./tools/samplelib
