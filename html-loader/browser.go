package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

type BrowserEngine struct {
	ID   string // edge | chrome | brave | default
	Name string
	Path string
}

func fileExists(p string) bool {
	if p == "" {
		return false
	}
	st, err := os.Stat(p)
	return err == nil && !st.IsDir()
}

// buildBrowserArgs constructs lightweight, isolated app-mode flags optimized for WebGL gaming.
func buildBrowserArgs(cfg Config, url string, profDir string, engineID string) []string {
	if engineID == "default" {
		return nil
	}

	args := []string{
		"--app=" + url,
		"--new-window",
		"--user-data-dir=" + profDir,
		"--no-first-run",
		"--no-default-browser-check",
		"--disable-extensions",
		"--disable-sync",
		"--disable-translate",
		"--disable-background-networking",
		"--disable-component-extensions-with-background-pages",
		"--disable-default-apps",
		"--disable-hang-monitor",
		"--disable-prompt-on-repost",
		"--metrics-recording-only",
		"--no-pings",
		"--autoplay-policy=no-user-gesture-required",
		"--disable-features=Translate,TranslateUI,msEdgeSidebarV2,msHubApps,AutofillServerCommunication,MediaRouter,CalculateNativeWinOcclusion,OptimizationHints",
	}

	if cfg.AntiThrottle {
		args = append(args,
			"--disable-renderer-backgrounding",
			"--disable-background-timer-throttling",
			"--disable-backgrounding-occluded-windows",
			"--disable-ipc-flooding-protection",
		)
	}

	if cfg.GPUBoost {
		args = append(args,
			"--ignore-gpu-blocklist",
			"--enable-webgl",
			"--enable-gpu-rasterization",
			"--enable-zero-copy",
			"--enable-accelerated-2d-canvas",
			"--force_high_performance_gpu",
			"--disable-software-rasterizer",
		)
	}

	switch strings.ToLower(strings.TrimSpace(cfg.Angle)) {
	case "d3d11":
		args = append(args, "--use-angle=d3d11")
	case "vulkan":
		args = append(args, "--use-angle=vulkan", "--enable-features=Vulkan")
	case "gl":
		args = append(args, "--use-angle=gl")
	}

	if cfg.LowMemory {
		args = append(args,
			"--disk-cache-size=10485760",
			"--media-cache-size=10485760",
			"--js-flags=--max-old-space-size=512",
			"--disable-smooth-scrolling",
		)
	}

	if cfg.UnlockFPS {
		args = append(args, "--disable-frame-rate-limit")
	}

	w, h, fs := parseWindowSize(cfg.WindowMode)
	if fs {
		args = append(args, "--start-fullscreen")
	} else if w > 0 && h > 0 {
		args = append(args, fmt.Sprintf("--window-size=%d,%d", w, h))
	}

	return args
}

func launchAppWindow(cfg Config, url string) (*exec.Cmd, BrowserEngine, error) {
	eng, err := resolveBrowserEngine(cfg.Engine)
	if err != nil {
		return nil, eng, err
	}

	if eng.ID == "default" {
		cmd := openDefaultBrowserCmd(url)
		if err := cmd.Start(); err != nil {
			return nil, eng, err
		}
		return cmd, eng, nil
	}

	prof := profileDir()
	_ = os.MkdirAll(prof, 0o755)
	args := buildBrowserArgs(cfg, url, prof, eng.ID)
	cmd := exec.Command(eng.Path, args...)
	if err := cmd.Start(); err != nil {
		return nil, eng, err
	}
	return cmd, eng, nil
}

// clearProfileCache deletes only the loader's isolated browser cache/profile.
// Game saves live in save/apex_save.json and are never touched.
func clearProfileCache() error {
	prof := profileDir()
	clean := filepath.Clean(prof)
	if clean == "" || clean == "." || clean == string(filepath.Separator) {
		return fmt.Errorf("invalid profile path")
	}
	if _, err := os.Stat(clean); os.IsNotExist(err) {
		return nil
	}
	return os.RemoveAll(clean)
}
