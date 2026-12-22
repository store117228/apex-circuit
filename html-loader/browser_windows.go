//go:build windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
)

func envPath(name string, parts ...string) string {
	base := os.Getenv(name)
	if base == "" {
		return ""
	}
	all := append([]string{base}, parts...)
	return filepath.Join(all...)
}

func firstExisting(candidates []string) string {
	for _, p := range candidates {
		if fileExists(p) {
			return p
		}
	}
	return ""
}

func queryEdgePath() string {
	cands := []string{
		envPath("ProgramFiles(x86)", "Microsoft", "Edge", "Application", "msedge.exe"),
		envPath("ProgramFiles", "Microsoft", "Edge", "Application", "msedge.exe"),
		envPath("LOCALAPPDATA", "Microsoft", "Edge", "Application", "msedge.exe"),
	}
	if p := firstExisting(cands); p != "" {
		return p
	}
	if p, err := exec.LookPath("msedge.exe"); err == nil {
		return p
	}
	return ""
}

func queryChromePath() string {
	cands := []string{
		envPath("ProgramFiles", "Google", "Chrome", "Application", "chrome.exe"),
		envPath("ProgramFiles(x86)", "Google", "Chrome", "Application", "chrome.exe"),
		envPath("LOCALAPPDATA", "Google", "Chrome", "Application", "chrome.exe"),
	}
	if p := firstExisting(cands); p != "" {
		return p
	}
	if p, err := exec.LookPath("chrome.exe"); err == nil {
		return p
	}
	return ""
}

func queryBravePath() string {
	cands := []string{
		envPath("ProgramFiles", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
		envPath("ProgramFiles(x86)", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
		envPath("LOCALAPPDATA", "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
	}
	if p := firstExisting(cands); p != "" {
		return p
	}
	if p, err := exec.LookPath("brave.exe"); err == nil {
		return p
	}
	return ""
}

func resolveBrowserEngine(requested string) (BrowserEngine, error) {
	req := strings.ToLower(strings.TrimSpace(requested))
	switch req {
	case "edge":
		if p := queryEdgePath(); p != "" {
			return BrowserEngine{ID: "edge", Name: "Microsoft Edge (앱 모드)", Path: p}, nil
		}
		return BrowserEngine{}, fmt.Errorf("Microsoft Edge 실행 파일을 찾을 수 없습니다")
	case "chrome":
		if p := queryChromePath(); p != "" {
			return BrowserEngine{ID: "chrome", Name: "Google Chrome (앱 모드)", Path: p}, nil
		}
		return BrowserEngine{}, fmt.Errorf("Google Chrome 실행 파일을 찾을 수 없습니다")
	case "brave":
		if p := queryBravePath(); p != "" {
			return BrowserEngine{ID: "brave", Name: "Brave (앱 모드)", Path: p}, nil
		}
		return BrowserEngine{}, fmt.Errorf("Brave 실행 파일을 찾을 수 없습니다")
	case "default":
		return BrowserEngine{ID: "default", Name: "기본 브라우저", Path: ""}, nil
	default:
		// Auto priority: Edge (lightest preinstalled Windows WebView2 engine) -> Brave -> Chrome -> Default
		if p := queryEdgePath(); p != "" {
			return BrowserEngine{ID: "edge", Name: "Microsoft Edge (앱 모드)", Path: p}, nil
		}
		if p := queryBravePath(); p != "" {
			return BrowserEngine{ID: "brave", Name: "Brave (앱 모드)", Path: p}, nil
		}
		if p := queryChromePath(); p != "" {
			return BrowserEngine{ID: "chrome", Name: "Google Chrome (앱 모드)", Path: p}, nil
		}
		return BrowserEngine{ID: "default", Name: "기본 브라우저", Path: ""}, nil
	}
}

func openDefaultBrowserCmd(url string) *exec.Cmd {
	cmd := exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	return cmd
}
