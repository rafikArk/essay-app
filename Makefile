SHELL := /bin/bash

export GOTOOLCHAIN := local

# Each npm and wails command runs with Node 22 from nvm on PATH.
NODE := source "$$HOME/.nvm/nvm.sh" && nvm use 22 >/dev/null
TAGS := webkit2_41

.PHONY: deps build test check dev windows sample-library package pdf-check demo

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

# One file for Windows 10 and 11. The WebView2 strategy "browser" opens the download page.
windows:
	$(NODE) && wails build -platform windows/amd64 -webview2 browser

# The sample library for the performance checks. XDG_DATA_HOME must name a scratch folder.
sample-library:
	go run -tags $(TAGS) ./tools/samplelib

# The Debian package, the program file, and SHA256SUMS in build/release/.
package: build
	tools/package/build-deb.sh

# The automatic PDF checks of the reference essays. It needs a DISPLAY.
pdf-check:
	tools/package/pdf-check.sh

# The demo: a new library in build/demo/, then the app on it with the tour.
# DEMO_LANG=en or DEMO_LANG=ar sets the interface language. The default follows the system.
DEMO_LANG ?= system

demo:
	tools/demo/run.sh $(DEMO_LANG)
