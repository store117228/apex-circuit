package main

import (
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	maxSaveBytes = 8 * 1024 * 1024 // 8 MiB, matches serve.ps1
	maxCacheItem = 16 * 1024 * 1024
)

var mimeTypes = map[string]string{
	".html":  "text/html; charset=utf-8",
	".htm":   "text/html; charset=utf-8",
	".css":   "text/css; charset=utf-8",
	".js":    "application/javascript; charset=utf-8",
	".mjs":   "application/javascript; charset=utf-8",
	".json":  "application/json; charset=utf-8",
	".png":   "image/png",
	".jpg":   "image/jpeg",
	".jpeg":  "image/jpeg",
	".webp":  "image/webp",
	".gif":   "image/gif",
	".svg":   "image/svg+xml",
	".ico":   "image/x-icon",
	".mp3":   "audio/mpeg",
	".wav":   "audio/wav",
	".ogg":   "audio/ogg",
	".m4a":   "audio/mp4",
	".woff":  "font/woff",
	".woff2": "font/woff2",
	".wasm":  "application/wasm",
	".txt":   "text/plain; charset=utf-8",
	".xml":   "application/xml; charset=utf-8",
}

type cachedAsset struct {
	data        []byte
	contentType string
	modTime     time.Time
	size        int64
	etag        string
}

// LocalServer is a fast, thread-safe, in-memory cached HTTP server
// with full compatibility for Apex Circuit's /api/ping and /api/save endpoints.
type LocalServer struct {
	root        string
	cleanRoot   string
	saveDir     string
	saveFile    string
	saveTmp     string
	saveBak     string
	enableSave  bool
	port        int
	url         string
	listener    net.Listener
	httpServer  *http.Server
	reused      bool

	cacheMu sync.RWMutex
	cache   map[string]cachedAsset

	saveMu sync.Mutex
}

func checkExistingApexServer(port int) bool {
	client := &http.Client{Timeout: 450 * time.Millisecond}
	resp, err := client.Get(fmt.Sprintf("http://127.0.0.1:%d/api/ping", port))
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return false
	}
	var payload struct {
		OK       bool `json:"ok"`
		SaveSync bool `json:"saveSync"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 4096)).Decode(&payload); err != nil {
		return false
	}
	return payload.OK && payload.SaveSync
}

func startLocalServer(root string, preferredPort int, enableSave bool) (*LocalServer, error) {
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return nil, err
	}
	cleanRoot := filepath.Clean(absRoot)

	if preferredPort <= 0 || preferredPort > 65535 {
		preferredPort = defaultPort
	}

	// If serving Apex Circuit and its API server is already running on preferredPort, reuse it!
	if enableSave && checkExistingApexServer(preferredPort) {
		return &LocalServer{
			root:       absRoot,
			cleanRoot:  cleanRoot,
			enableSave: true,
			port:       preferredPort,
			url:        fmt.Sprintf("http://127.0.0.1:%d", preferredPort),
			reused:     true,
		}, nil
	}

	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", preferredPort))
	if err != nil {
		// Fall back to an ephemeral localhost port if preferredPort is occupied by another app.
		ln, err = net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			return nil, err
		}
	}

	port := ln.Addr().(*net.TCPAddr).Port
	saveDir := filepath.Join(absRoot, "save")
	s := &LocalServer{
		root:       absRoot,
		cleanRoot:  cleanRoot,
		saveDir:    saveDir,
		saveFile:   filepath.Join(saveDir, "apex_save.json"),
		saveTmp:    filepath.Join(saveDir, "apex_save.json.tmp"),
		saveBak:    filepath.Join(saveDir, "apex_save.bak.json"),
		enableSave: enableSave,
		port:       port,
		url:        fmt.Sprintf("http://127.0.0.1:%d", port),
		listener:   ln,
		cache:      make(map[string]cachedAsset, 64),
	}

	s.httpServer = &http.Server{
		Handler:           s,
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		_ = s.httpServer.Serve(ln)
	}()

	return s, nil
}

func (s *LocalServer) Close() {
	if s == nil || s.reused || s.httpServer == nil {
		return
	}
	_ = s.httpServer.Close()
}

func (s *LocalServer) URLFor(startPath string) string {
	if !strings.HasPrefix(startPath, "/") {
		startPath = "/" + startPath
	}
	return s.url + startPath
}

func (s *LocalServer) CacheCount() int {
	if s == nil || s.reused {
		return 0
	}
	s.cacheMu.RLock()
	defer s.cacheMu.RUnlock()
	return len(s.cache)
}

func (s *LocalServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	reqPath := r.URL.Path

	if reqPath == "/api/ping" {
		writeJSON(w, http.StatusOK, []byte(`{"ok":true,"saveSync":true,"loader":"apex-html-loader"}`))
		return
	}

	if reqPath == "/api/save" {
		if !s.enableSave {
			writeJSON(w, http.StatusNotFound, []byte(`{"ok":false,"error":"Save sync disabled"}`))
			return
		}
		s.handleSave(w, r)
		return
	}

	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}

	if reqPath == "/" {
		reqPath = "/index.html"
	}

	fullPath, ok := s.safeJoin(reqPath)
	if !ok {
		w.WriteHeader(http.StatusForbidden)
		return
	}

	asset, err := s.loadAsset(fullPath)
	if err != nil {
		if os.IsNotExist(err) {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", asset.contentType)
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("ETag", asset.etag)
	if inm := r.Header.Get("If-None-Match"); inm != "" && inm == asset.etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	w.Header().Set("Content-Length", strconv.Itoa(len(asset.data)))
	if r.Method == http.MethodHead {
		w.WriteHeader(http.StatusOK)
		return
	}
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(asset.data)
}

func (s *LocalServer) safeJoin(reqPath string) (string, bool) {
	rel := strings.TrimPrefix(filepath.FromSlash(filepath.Clean("/"+reqPath)), string(filepath.Separator))
	full := filepath.Clean(filepath.Join(s.cleanRoot, rel))
	if full == s.cleanRoot {
		return "", false
	}
	prefix := s.cleanRoot + string(filepath.Separator)
	if !strings.HasPrefix(strings.ToLower(full), strings.ToLower(prefix)) {
		return "", false
	}
	return full, true
}

func (s *LocalServer) loadAsset(fullPath string) (cachedAsset, error) {
	st, err := os.Stat(fullPath)
	if err != nil {
		return cachedAsset{}, err
	}
	if st.IsDir() {
		idx := filepath.Join(fullPath, "index.html")
		st2, err2 := os.Stat(idx)
		if err2 != nil || st2.IsDir() {
			return cachedAsset{}, os.ErrNotExist
		}
		fullPath = idx
		st = st2
	}

	s.cacheMu.RLock()
	cached, found := s.cache[fullPath]
	s.cacheMu.RUnlock()
	if found && cached.size == st.Size() && cached.modTime.Equal(st.ModTime()) {
		return cached, nil
	}

	data, err := os.ReadFile(fullPath)
	if err != nil {
		return cachedAsset{}, err
	}

	ext := strings.ToLower(filepath.Ext(fullPath))
	ct, ok := mimeTypes[ext]
	if !ok {
		ct = "application/octet-stream"
	}

	sum := sha1.Sum(data)
	asset := cachedAsset{
		data:        data,
		contentType: ct,
		modTime:     st.ModTime(),
		size:        st.Size(),
		etag:        `"` + hex.EncodeToString(sum[:8]) + `"`,
	}

	if st.Size() <= maxCacheItem {
		s.cacheMu.Lock()
		s.cache[fullPath] = asset
		s.cacheMu.Unlock()
	}

	return asset, nil
}

func writeJSON(w http.ResponseWriter, status int, body []byte) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Length", strconv.Itoa(len(body)))
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

type saveFileDoc struct {
	Version   int               `json:"version"`
	UpdatedAt string            `json:"updatedAt,omitempty"`
	Keys      map[string]string `json:"keys"`
}

type savePostPayload struct {
	Op     string                 `json:"op"`
	Keys   map[string]interface{} `json:"keys"`
	Set    map[string]interface{} `json:"set"`
	Remove []string               `json:"remove"`
}

func stringifySaveValue(v interface{}) (string, bool) {
	if v == nil {
		return "", false
	}
	switch t := v.(type) {
	case string:
		return t, true
	case bool:
		return strconv.FormatBool(t), true
	case float64:
		return strconv.FormatFloat(t, 'f', -1, 64), true
	default:
		b, err := json.Marshal(t)
		if err != nil {
			return "", false
		}
		return string(b), true
	}
}

func readManagedKeys(path string) (map[string]string, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	if len(strings.TrimSpace(string(raw))) == 0 {
		return map[string]string{}, nil
	}
	var parsed struct {
		Keys map[string]interface{} `json:"keys"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return nil, err
	}
	out := make(map[string]string, len(parsed.Keys))
	for k, v := range parsed.Keys {
		if strings.HasPrefix(k, "apex_circuit_") {
			if sv, ok := stringifySaveValue(v); ok {
				out[k] = sv
			}
		}
	}
	return out, nil
}

func copyFile(src, dst string) error {
	data, err := os.ReadFile(src)
	if err != nil {
		return err
	}
	return os.WriteFile(dst, data, 0o644)
}

func (s *LocalServer) handleSave(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		s.saveMu.Lock()
		raw, err := os.ReadFile(s.saveFile)
		s.saveMu.Unlock()
		if err != nil || len(strings.TrimSpace(string(raw))) == 0 {
			writeJSON(w, http.StatusOK, []byte(`{"version":1,"keys":{}}`))
			return
		}
		writeJSON(w, http.StatusOK, raw)

	case http.MethodPost:
		if r.ContentLength > maxSaveBytes {
			writeJSON(w, http.StatusRequestEntityTooLarge, []byte(`{"ok":false,"error":"Payload too large"}`))
			return
		}
		body, err := io.ReadAll(io.LimitReader(r.Body, maxSaveBytes+1))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, []byte(`{"ok":false,"error":"Read failed"}`))
			return
		}
		if len(body) > maxSaveBytes {
			writeJSON(w, http.StatusRequestEntityTooLarge, []byte(`{"ok":false,"error":"Payload too large"}`))
			return
		}

		var payload savePostPayload
		if err := json.Unmarshal(body, &payload); err != nil {
			writeJSON(w, http.StatusBadRequest, []byte(`{"ok":false,"error":"Invalid JSON"}`))
			return
		}

		op := payload.Op
		if op == "" {
			op = "patch"
		}

		s.saveMu.Lock()
		defer s.saveMu.Unlock()

		merged := map[string]string{}
		if op != "replace" {
			existing, err := readManagedKeys(s.saveFile)
			if err != nil && !os.IsNotExist(err) {
				// Fallback to backup if primary save is corrupted.
				existing, _ = readManagedKeys(s.saveBak)
			}
			for k, v := range existing {
				merged[k] = v
			}
		}

		if op == "replace" {
			for k, v := range payload.Keys {
				if strings.HasPrefix(k, "apex_circuit_") {
					if sv, ok := stringifySaveValue(v); ok {
						merged[k] = sv
					}
				}
			}
		}

		for k, v := range payload.Set {
			if strings.HasPrefix(k, "apex_circuit_") {
				if sv, ok := stringifySaveValue(v); ok {
					merged[k] = sv
				}
			}
		}

		for _, rk := range payload.Remove {
			delete(merged, rk)
		}

		if err := os.MkdirAll(s.saveDir, 0o755); err != nil {
			writeJSON(w, http.StatusInternalServerError, []byte(`{"ok":false,"error":"Mkdir failed"}`))
			return
		}

		doc := saveFileDoc{
			Version:   1,
			UpdatedAt: time.Now().UTC().Format(time.RFC3339Nano),
			Keys:      merged,
		}
		outJSON, err := json.MarshalIndent(doc, "", "  ")
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, []byte(`{"ok":false,"error":"Marshal failed"}`))
			return
		}

		if err := os.WriteFile(s.saveTmp, outJSON, 0o644); err != nil {
			writeJSON(w, http.StatusInternalServerError, []byte(`{"ok":false,"error":"Write tmp failed"}`))
			return
		}
		if _, err := os.Stat(s.saveFile); err == nil {
			_ = copyFile(s.saveFile, s.saveBak)
		}
		if err := os.Rename(s.saveTmp, s.saveFile); err != nil {
			if cpErr := copyFile(s.saveTmp, s.saveFile); cpErr != nil {
				writeJSON(w, http.StatusInternalServerError, []byte(`{"ok":false,"error":"Save replace failed"}`))
				return
			}
			_ = os.Remove(s.saveTmp)
		}

		resp := fmt.Sprintf(`{"ok":true,"keyCount":%d}`, len(merged))
		writeJSON(w, http.StatusOK, []byte(resp))

	default:
		writeJSON(w, http.StatusMethodNotAllowed, []byte(`{"ok":false,"error":"Method not allowed"}`))
	}
}
