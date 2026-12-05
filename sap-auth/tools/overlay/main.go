// Prepare a writable copy of the exactly pinned module; never modify GOMODCACHE.
package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func main() {
	data, err := exec.Command("go", "list", "-m", "-json", "github.com/majd/ipatool/v2").Output()
	if err != nil {
		panic(err)
	}
	var module struct {
		Dir     string
		Version string
	}
	if err = json.Unmarshal(data, &module); err != nil {
		panic(err)
	}
	target, err := filepath.Abs(filepath.Join(".ipatool", module.Version))
	if err != nil {
		panic(err)
	}
	if _, err = os.Stat(filepath.Join(target, "go.mod")); err != nil {
		if err = os.MkdirAll(target, 0700); err != nil {
			panic(err)
		}
		if err = os.CopyFS(target, os.DirFS(module.Dir)); err != nil {
			panic(err)
		}
	}
	data, err = os.ReadFile("bridge/asspp_web.go.txt")
	if err != nil {
		panic(err)
	}
	if err = os.WriteFile(filepath.Join(target, "pkg", "appstore", "asspp_web.go"), data, 0600); err != nil {
		panic(err)
	}
	for _, extra := range [][2]string{
		{"bridge/emulator_pool.go.txt", filepath.Join("internal", "store", "emulator", "asspp_pool.go")},
		{"bridge/backend_fast.go.txt", filepath.Join("internal", "store", "asspp_fast.go")},
	} {
		content, readErr := os.ReadFile(extra[0])
		if readErr != nil {
			panic(readErr)
		}
		if writeErr := os.WriteFile(filepath.Join(target, extra[1]), content, 0600); writeErr != nil {
			panic(writeErr)
		}
	}
	patchFile(
		filepath.Join(target, "internal", "store", "emulator", "runtime.go"),
		"func Open(ctx context.Context, imageData []byte, prepared storeprofile.Data) (*Runtime, error) {\n\treturn open(ctx, imageData, prepared, false)\n}",
		"func Open(ctx context.Context, imageData []byte, prepared storeprofile.Data) (*Runtime, error) {\n\tif r := popWarmRuntime(ctx); r != nil {\n\t\treturn r, nil\n\t}\n\treturn open(ctx, imageData, prepared, false)\n}",
	)
	patchFile(
		filepath.Join(target, "internal", "store", "backend.go"),
		"\tif e.operation == \"bag-direct\" {",
		"\tif e.operation == \"bag-direct\" || isDirectBypass(e.operation, request.URL) {",
	)
	patchFile(
		filepath.Join(target, "internal", "store", "backend.go"),
		"\t\treturn e.backend.requestTransport(emulator.Request{Operation: \"authenticate\", Timeout: request.Timeout})(direct)",
		"\t\tif e.operation == \"bag-direct\" {\n\t\t\treturn cachedBagFetch(request.URL, func() (*http.Response, error) {\n\t\t\t\treturn e.backend.requestTransport(emulator.Request{Operation: \"authenticate\", Timeout: request.Timeout})(direct)\n\t\t\t})\n\t\t}\n\t\treturn e.backend.requestTransport(emulator.Request{Operation: e.operation, Timeout: request.Timeout})(direct)",
	)
	patchFile(
		filepath.Join(target, "internal", "store", "backend.go"),
		"\tif e.operation == \"sap\" {\n\t\treturn e.backend.requestTransport(emulator.Request{Operation: \"authenticate\"})(request)\n\t}",
		"\tif e.operation == \"sap\" {\n\t\treturn e.backend.requestTransport(emulator.Request{Operation: \"authenticate\"})(request)\n\t}\n\tif isDirectBypass(e.operation, request.URL.String()) {\n\t\treturn e.backend.requestTransport(emulator.Request{Operation: e.operation, Stream: e.operation == \"transfer\"})(request)\n\t}",
	)
	for _, name := range []string{"mod", "sum"} {
		data, err = os.ReadFile("go." + name)
		if err != nil {
			panic(err)
		}
		if err = os.WriteFile("bridge."+name, data, 0600); err != nil {
			panic(err)
		}
	}
	cmd := exec.Command("go", "mod", "edit", "-modfile=bridge.mod", "-replace=github.com/majd/ipatool/v2="+target)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err = cmd.Run(); err != nil {
		panic(err)
	}
}

func patchFile(path, oldText, newText string) {
	raw, err := os.ReadFile(path)
	if err != nil {
		panic(err)
	}
	content := string(raw)
	if strings.Contains(content, newText) {
		return
	}
	if !strings.Contains(content, oldText) {
		panic("overlay patch target not found in " + path)
	}
	updated := strings.Replace(content, oldText, newText, 1)
	if err = os.WriteFile(path, []byte(updated), 0600); err != nil {
		panic(err)
	}
}
