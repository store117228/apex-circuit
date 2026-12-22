package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestServerStaticCacheETagAndTraversal(t *testing.T) {
	dir := t.TempDir()
	htmlPath := filepath.Join(dir, "index.html")
	if err := os.WriteFile(htmlPath, []byte("<h1>hello v1</h1>"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "app.js"), []byte("console.log(1);"), 0o644); err != nil {
		t.Fatal(err)
	}

	srv, err := startLocalServer(dir, 0, false)
	if err != nil {
		t.Fatal(err)
	}
	defer srv.Close()

	// 1. Fetch index.html
	resp, err := http.Get(srv.URLFor("/"))
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 200 || string(body) != "<h1>hello v1</h1>" {
		t.Fatalf("unexpected response: %d %q", resp.StatusCode, body)
	}
	if ct := resp.Header.Get("Content-Type"); !strings.Contains(ct, "text/html") {
		t.Fatalf("unexpected content-type: %s", ct)
	}
	etag := resp.Header.Get("ETag")
	if etag == "" {
		t.Fatal("expected ETag header")
	}

	// 2. Conditional GET -> 304
	req, _ := http.NewRequest(http.MethodGet, srv.URLFor("/"), nil)
	req.Header.Set("If-None-Match", etag)
	resp304, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp304.Body.Close()
	if resp304.StatusCode != http.StatusNotModified {
		t.Fatalf("expected 304, got %d", resp304.StatusCode)
	}

	// 3. MIME type for JS
	respJS, err := http.Get(srv.URLFor("/app.js?v=123"))
	if err != nil {
		t.Fatal(err)
	}
	respJS.Body.Close()
	if !strings.Contains(respJS.Header.Get("Content-Type"), "javascript") {
		t.Fatalf("expected javascript content-type, got %s", respJS.Header.Get("Content-Type"))
	}

	// 4. Cache invalidates on file modification
	time.Sleep(20 * time.Millisecond)
	if err := os.WriteFile(htmlPath, []byte("<h1>hello v2 updated</h1>"), 0o644); err != nil {
		t.Fatal(err)
	}
	resp2, err := http.Get(srv.URLFor("/"))
	if err != nil {
		t.Fatal(err)
	}
	body2, _ := io.ReadAll(resp2.Body)
	resp2.Body.Close()
	if string(body2) != "<h1>hello v2 updated</h1>" {
		t.Fatalf("expected updated body, got %q", body2)
	}
	if srv.CacheCount() < 2 {
		t.Fatalf("expected cached entries >= 2, got %d", srv.CacheCount())
	}

	// 5. Path traversal blocked
	respTrav, err := http.Get(srv.URLFor("/../secret.txt"))
	if err != nil {
		t.Fatal(err)
	}
	respTrav.Body.Close()
	if respTrav.StatusCode != http.StatusNotFound && respTrav.StatusCode != http.StatusForbidden {
		t.Fatalf("expected traversal blocked, got %d", respTrav.StatusCode)
	}
}

func TestApexSaveSyncCompatibility(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("ok"), 0o644); err != nil {
		t.Fatal(err)
	}
	srv, err := startLocalServer(dir, 0, true)
	if err != nil {
		t.Fatal(err)
	}
	defer srv.Close()

	// Ping check
	if !checkExistingApexServer(srv.port) {
		t.Fatal("checkExistingApexServer returned false for live server")
	}

	// Empty GET
	resp, err := http.Get(srv.URLFor("/api/save"))
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if string(body) != `{"version":1,"keys":{}}` {
		t.Fatalf("unexpected initial save: %s", body)
	}

	// POST replace (filters out non-apex keys)
	post := func(payload string) string {
		r, err := http.Post(srv.URLFor("/api/save"), "application/json", strings.NewReader(payload))
		if err != nil {
			t.Fatal(err)
		}
		defer r.Body.Close()
		b, _ := io.ReadAll(r.Body)
		if r.StatusCode != 200 {
			t.Fatalf("POST failed (%d): %s", r.StatusCode, b)
		}
		return string(b)
	}

	res := post(`{"op":"replace","keys":{"apex_circuit_a":"1","apex_circuit_b":"2","other_key":"ignored"}}`)
	if !strings.Contains(res, `"keyCount":2`) {
		t.Fatalf("expected keyCount 2, got %s", res)
	}

	// POST patch set + remove (also creates .bak.json)
	res = post(`{"op":"patch","set":{"apex_circuit_c":"3"},"remove":["apex_circuit_a"]}`)
	if !strings.Contains(res, `"keyCount":2`) {
		t.Fatalf("expected keyCount 2 after patch, got %s", res)
	}

	// Backup file exists
	bakPath := filepath.Join(dir, "save", "apex_save.bak.json")
	if _, err := os.Stat(bakPath); err != nil {
		t.Fatalf("expected backup file: %v", err)
	}

	// Corrupt primary save -> patch should recover from backup!
	savePath := filepath.Join(dir, "save", "apex_save.json")
	if err := os.WriteFile(savePath, []byte("{corrupt json"), 0o644); err != nil {
		t.Fatal(err)
	}
	post(`{"op":"patch","set":{"apex_circuit_d":"4"}}`)

	getResp, err := http.Get(srv.URLFor("/api/save"))
	if err != nil {
		t.Fatal(err)
	}
	var doc saveFileDoc
	if err := json.NewDecoder(getResp.Body).Decode(&doc); err != nil {
		t.Fatal(err)
	}
	getResp.Body.Close()
	if doc.Keys["apex_circuit_a"] != "1" || doc.Keys["apex_circuit_b"] != "2" || doc.Keys["apex_circuit_d"] != "4" {
		t.Fatalf("backup recovery failed: %#v", doc.Keys)
	}

	// Oversized payload -> 413
	big := bytes.Repeat([]byte("a"), maxSaveBytes+10)
	bigResp, err := http.Post(srv.URLFor("/api/save"), "application/json", bytes.NewReader(big))
	if err != nil {
		t.Fatal(err)
	}
	bigResp.Body.Close()
	if bigResp.StatusCode != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 413, got %d", bigResp.StatusCode)
	}
}

func TestBuildBrowserArgs(t *testing.T) {
	cfg := defaultConfig()
	cfg.LowMemory = true
	cfg.UnlockFPS = true
	cfg.WindowMode = "fullscreen"

	args := buildBrowserArgs(cfg, "http://127.0.0.1:8765/", "/tmp/prof", "edge")
	joined := strings.Join(args, " ")

	mustContain := []string{
		"--app=http://127.0.0.1:8765/",
		"--user-data-dir=/tmp/prof",
		"--disable-extensions",
		"--ignore-gpu-blocklist",
		"--force_high_performance_gpu",
		"--use-angle=d3d11",
		"--disable-renderer-backgrounding",
		"--disable-frame-rate-limit",
		"--js-flags=--max-old-space-size=512",
		"--start-fullscreen",
	}
	for _, m := range mustContain {
		if !strings.Contains(joined, m) {
			t.Errorf("expected arg %q in %s", m, joined)
		}
	}
}

func TestServesRealApexCircuit(t *testing.T) {
	realApex := filepath.Join("..", "apex-circuit", "apex-circuit")
	if !isApexCircuitDir(realApex) {
		t.Skip("apex-circuit folder not present")
	}
	srv, err := startLocalServer(realApex, 0, true)
	if err != nil {
		t.Fatal(err)
	}
	defer srv.Close()

	resp, err := http.Get(srv.URLFor("/"))
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 200 || !strings.Contains(string(body), "APEX CIRCUIT") {
		t.Fatalf("failed serving real index.html: %d", resp.StatusCode)
	}
}

func TestIsWebURL(t *testing.T) {
	if !isWebURL(defaultApexURL) {
		t.Fatalf("expected defaultApexURL to be detected as web URL: %s", defaultApexURL)
	}
	if !isWebURL("http://example.com") || !isWebURL("  HTTPS://example.com/game  ") {
		t.Fatal("expected http/https URLs to be detected")
	}
	if isWebURL("index.html") || isWebURL(`C:\games\index.html`) || isWebURL("") {
		t.Fatal("local paths should not be detected as web URLs")
	}
	cfg := defaultConfig()
	if cfg.TargetHTML != defaultApexURL {
		t.Fatalf("expected default TargetHTML to be %s, got %s", defaultApexURL, cfg.TargetHTML)
	}
}
