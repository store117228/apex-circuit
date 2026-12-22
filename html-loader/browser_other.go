//go:build !windows

package main

import (
	"fmt"
	"os/exec"
	"runtime"
	"strings"
)

func lookupAny(names ...string) string {
	for _, n := range names {
		if p, err := exec.LookPath(n); err == nil {
			return p
		}
	}
	return ""
}

func resolveBrowserEngine(requested string) (BrowserEngine, error) {
	req := strings.ToLower(strings.TrimSpace(requested))
	switch req {
	case "edge":
		if p := lookupAny("microsoft-edge", "microsoft-edge-stable"); p != "" {
			return BrowserEngine{ID: "edge", Name: "Microsoft Edge (app)", Path: p}, nil
		}
		return BrowserEngine{}, fmt.Errorf("microsoft-edge not found")
	case "chrome":
		if p := lookupAny("google-chrome", "chromium", "chromium-browser"); p != "" {
			return BrowserEngine{ID: "chrome", Name: "Chrome/Chromium (app)", Path: p}, nil
		}
		return BrowserEngine{}, fmt.Errorf("chrome/chromium not found")
	case "brave":
		if p := lookupAny("brave-browser", "brave"); p != "" {
			return BrowserEngine{ID: "brave", Name: "Brave (app)", Path: p}, nil
		}
		return BrowserEngine{}, fmt.Errorf("brave not found")
	case "default":
		return BrowserEngine{ID: "default", Name: "Default Browser", Path: ""}, nil
	default:
		if p := lookupAny("microsoft-edge", "microsoft-edge-stable"); p != "" {
			return BrowserEngine{ID: "edge", Name: "Microsoft Edge (app)", Path: p}, nil
		}
		if p := lookupAny("brave-browser", "brave"); p != "" {
			return BrowserEngine{ID: "brave", Name: "Brave (app)", Path: p}, nil
		}
		if p := lookupAny("google-chrome", "chromium", "chromium-browser"); p != "" {
			return BrowserEngine{ID: "chrome", Name: "Chrome/Chromium (app)", Path: p}, nil
		}
		return BrowserEngine{ID: "default", Name: "Default Browser", Path: ""}, nil
	}
}

func openDefaultBrowserCmd(url string) *exec.Cmd {
	if runtime.GOOS == "darwin" {
		return exec.Command("open", url)
	}
	return exec.Command("xdg-open", url)
}
