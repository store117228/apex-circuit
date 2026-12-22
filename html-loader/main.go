package main

import (
	"flag"
	"fmt"
	"os"
	"os/signal"
	"strings"
	"syscall"
)

func runQuick(cfg Config) error {
	target := strings.TrimSpace(cfg.TargetHTML)
	if target == "" {
		target = defaultApexURL
	}

	if isWebURL(target) {
		cmd, eng, err := launchAppWindow(cfg, target)
		if err != nil {
			return fmt.Errorf("브라우저 실행 실패: %w", err)
		}
		fmt.Printf("APEX HTML Loader 실행 중 (웹 모드): %s (%s)\n", target, eng.Name)
		if eng.ID == "default" {
			return nil
		}
		_ = cmd.Wait()
		return nil
	}

	rootDir, startPath, isApex, err := resolveTarget(target)
	if err != nil {
		return fmt.Errorf("HTML 파일을 찾을 수 없습니다 (URL 또는 로컬 경로를 지정하세요): %w", err)
	}

	srv, err := startLocalServer(rootDir, cfg.Port, isApex)
	if err != nil {
		return fmt.Errorf("로컬 HTTP 서버 시작 실패: %w", err)
	}

	url := srv.URLFor(startPath)
	cmd, eng, err := launchAppWindow(cfg, url)
	if err != nil {
		srv.Close()
		return fmt.Errorf("브라우저 실행 실패: %w", err)
	}

	fmt.Printf("APEX HTML Loader 실행 중: %s (%s)\n", url, eng.Name)
	if eng.ID == "default" {
		// Wait for Ctrl+C when using the OS default browser handler.
		waitForSignal()
		srv.Close()
		return nil
	}

	_ = cmd.Wait()
	if cfg.AutoExitServer {
		srv.Close()
	}
	return nil
}

func runServerOnly(cfg Config) error {
	rootDir, startPath, isApex, err := resolveTarget(cfg.TargetHTML)
	if err != nil {
		return err
	}
	srv, err := startLocalServer(rootDir, cfg.Port, isApex)
	if err != nil {
		return err
	}
	fmt.Printf("APEX HTML Loader HTTP server listening on %s\n", srv.URLFor(startPath))
	fmt.Printf("Root: %s (saveSync=%v, reused=%v)\n", rootDir, isApex, srv.reused)
	if srv.reused {
		return nil
	}
	waitForSignal()
	srv.Close()
	return nil
}

func waitForSignal() {
	ch := make(chan os.Signal, 1)
	signal.Notify(ch, os.Interrupt, syscall.SIGTERM)
	<-ch
}

func main() {
	cfg := loadConfig()

	var (
		flagQuick      = flag.Bool("quick", false, "GUI 없이 즉시 실행")
		flagApex       = flag.Bool("apex", false, "APEX CIRCUIT(GitHub Pages)을 즉시 실행")
		flagServerOnly = flag.Bool("server-only", false, "브라우저 없이 로컬 HTTP 서버만 실행")
		flagFile       = flag.String("file", "", "실행할 HTML 파일, 폴더 또는 웹 URL")
		flagPort       = flag.Int("port", cfg.Port, "로컬 서버 포트 (기본 8765)")
		flagEngine     = flag.String("engine", cfg.Engine, "브라우저 엔진 (auto|edge|chrome|brave|default)")
		flagAngle      = flag.String("angle", cfg.Angle, "ANGLE 백엔드 (d3d11|default|vulkan|gl)")
		flagSize       = flag.String("size", cfg.WindowMode, "창 크기 (1280x720|1600x900|1920x1080|fullscreen)")
		flagFullscreen = flag.Bool("fullscreen", false, "전체화면으로 실행")
		flagUnlockFPS  = flag.Bool("unlock-fps", cfg.UnlockFPS, "프레임 제한 해제")
		flagLowMem     = flag.Bool("low-mem", cfg.LowMemory, "저사양 경량 메모리 모드")
		flagKeepSrv    = flag.Bool("keep-server", false, "게임 종료 후에도 서버 유지")
		flagClearCache = flag.Bool("clear-cache", false, "임시 브라우저 캐시 비우기")
	)
	flag.Parse()

	if *flagClearCache {
		if err := clearProfileCache(); err != nil {
			fmt.Fprintln(os.Stderr, "캐시 정리 실패:", err)
			os.Exit(1)
		}
		fmt.Println("임시 브라우저 캐시가 정리되었습니다.")
		if !*flagQuick && !*flagApex && !*flagServerOnly && *flagFile == "" && flag.NArg() == 0 {
			return
		}
	}

	cfg.Port = *flagPort
	cfg.Engine = *flagEngine
	cfg.Angle = *flagAngle
	cfg.WindowMode = *flagSize
	if *flagFullscreen {
		cfg.WindowMode = "fullscreen"
	}
	cfg.UnlockFPS = *flagUnlockFPS
	cfg.LowMemory = *flagLowMem
	if *flagKeepSrv {
		cfg.AutoExitServer = false
	}

	if *flagFile != "" {
		cfg.TargetHTML = *flagFile
	} else if flag.NArg() > 0 {
		// Supports dragging an .html file or passing a URL directly onto ApexHtmlLoader.exe!
		arg := strings.TrimSpace(flag.Arg(0))
		if arg != "" {
			cfg.TargetHTML = arg
			*flagQuick = true
		}
	}

	if *flagApex {
		cfg.TargetHTML = defaultApexURL
		*flagQuick = true
	}

	if *flagServerOnly {
		if err := runServerOnly(cfg); err != nil {
			fmt.Fprintln(os.Stderr, "서버 오류:", err)
			os.Exit(1)
		}
		return
	}

	if *flagQuick {
		if err := runQuick(cfg); err != nil {
			fmt.Fprintln(os.Stderr, "실행 오류:", err)
			os.Exit(1)
		}
		return
	}

	runGUI(cfg)
}
