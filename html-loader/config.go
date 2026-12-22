package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
)

const (
	defaultPort      = 8765
	defaultApexURL   = "https://store117228.github.io/apex-circuit/"
	configFileName   = "loader.json"
	profileDirName   = ".loader-profile"
	defaultWinWidth  = 1280
	defaultWinHeight = 720
)

type Config struct {
	TargetHTML     string `json:"targetHtml"`
	Engine         string `json:"engine"`         // auto | edge | chrome | brave | default
	Angle          string `json:"angle"`          // d3d11 | default | vulkan | gl
	WindowMode     string `json:"windowMode"`     // 1280x720 | 1600x900 | 1920x1080 | fullscreen
	GPUBoost       bool   `json:"gpuBoost"`       // force high-perf GPU + WebGL accel flags
	AntiThrottle   bool   `json:"antiThrottle"`   // disable background throttling & bloat
	LowMemory      bool   `json:"lowMemory"`      // lower V8 heap / cache for low-spec PCs
	UnlockFPS      bool   `json:"unlockFps"`      // --disable-frame-rate-limit
	AutoExitServer bool   `json:"autoExitServer"` // stop server when game window closes
	Port           int    `json:"port"`
}

func defaultConfig() Config {
	return Config{
		TargetHTML:     defaultApexURL,
		Engine:         "auto",
		Angle:          "d3d11",
		WindowMode:     "1280x720",
		GPUBoost:       true,
		AntiThrottle:   true,
		LowMemory:      false,
		UnlockFPS:      false,
		AutoExitServer: true,
		Port:           defaultPort,
	}
}

func isWebURL(raw string) bool {
	s := strings.ToLower(strings.TrimSpace(raw))
	return strings.HasPrefix(s, "https://") || strings.HasPrefix(s, "http://")
}

func exeDir() string {
	exe, err := os.Executable()
	if err != nil {
		wd, _ := os.Getwd()
		return wd
	}
	dir := filepath.Dir(exe)
	if resolved, err := filepath.EvalSymlinks(dir); err == nil {
		return resolved
	}
	return dir
}

func configPath() string {
	return filepath.Join(exeDir(), configFileName)
}

func profileDir() string {
	// Keep browser cache/profile inside LocalAppData on Windows if available
	// so the game folder stays clean, otherwise next to the loader exe.
	if local := os.Getenv("LOCALAPPDATA"); local != "" {
		return filepath.Join(local, "ApexHtmlLoader", "profile")
	}
	if cfgDir, err := os.UserCacheDir(); err == nil && cfgDir != "" {
		return filepath.Join(cfgDir, "apex-html-loader", "profile")
	}
	return filepath.Join(exeDir(), profileDirName)
}

func loadConfig() Config {
	cfg := defaultConfig()
	data, err := os.ReadFile(configPath())
	if err != nil {
		return cfg
	}
	_ = json.Unmarshal(data, &cfg)
	if cfg.Engine == "" {
		cfg.Engine = "auto"
	}
	if cfg.Angle == "" {
		cfg.Angle = "d3d11"
	}
	if cfg.WindowMode == "" {
		cfg.WindowMode = "1280x720"
	}
	if cfg.Port <= 0 || cfg.Port > 65535 {
		cfg.Port = defaultPort
	}
	return cfg
}

func saveConfig(cfg Config) error {
	if cfg.Port <= 0 || cfg.Port > 65535 {
		cfg.Port = defaultPort
	}
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(configPath(), data, 0o644)
}

// isApexCircuitDir checks whether dir contains Apex Circuit's index.html & save-sync.js.
func isApexCircuitDir(dir string) bool {
	if dir == "" {
		return false
	}
	idx := filepath.Join(dir, "index.html")
	syncJS := filepath.Join(dir, "js", "save-sync.js")
	if st, err := os.Stat(idx); err == nil && !st.IsDir() {
		if st2, err2 := os.Stat(syncJS); err2 == nil && !st2.IsDir() {
			return true
		}
	}
	return false
}

// findApexHTML searches common relative locations near the executable and cwd.
func findApexHTML() string {
	var bases []string
	bases = append(bases, exeDir())
	if wd, err := os.Getwd(); err == nil && wd != bases[0] {
		bases = append(bases, wd)
	}

	relCandidates := []string{
		".",
		filepath.Join("apex-circuit", "apex-circuit"),
		"apex-circuit",
		filepath.Join("..", "apex-circuit", "apex-circuit"),
		filepath.Join("..", "apex-circuit"),
		"..",
	}

	for _, base := range bases {
		for _, rel := range relCandidates {
			cand := filepath.Clean(filepath.Join(base, rel))
			if isApexCircuitDir(cand) {
				return filepath.Join(cand, "index.html")
			}
		}
	}
	return ""
}

// resolveTarget splits a target HTML file path (or directory) into (rootDir, startPath, isApex).
func resolveTarget(raw string) (rootDir string, startPath string, isApex bool, err error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		trimmed = findApexHTML()
		if trimmed == "" {
			return "", "", false, os.ErrNotExist
		}
	}
	abs, err := filepath.Abs(trimmed)
	if err != nil {
		return "", "", false, err
	}
	st, err := os.Stat(abs)
	if err != nil {
		return "", "", false, err
	}
	if st.IsDir() {
		idx := filepath.Join(abs, "index.html")
		if _, err := os.Stat(idx); err != nil {
			return "", "", false, err
		}
		return abs, "/", isApexCircuitDir(abs), nil
	}
	root := filepath.Dir(abs)
	base := filepath.Base(abs)
	if strings.EqualFold(base, "index.html") {
		return root, "/", isApexCircuitDir(root), nil
	}
	return root, "/" + base, isApexCircuitDir(root), nil
}

func parseWindowSize(mode string) (width, height int, fullscreen bool) {
	switch strings.ToLower(strings.TrimSpace(mode)) {
	case "fullscreen", "전체화면":
		return 0, 0, true
	case "1600x900":
		return 1600, 900, false
	case "1920x1080":
		return 1920, 1080, false
	case "1280x720", "":
		return defaultWinWidth, defaultWinHeight, false
	default:
		return defaultWinWidth, defaultWinHeight, false
	}
}
