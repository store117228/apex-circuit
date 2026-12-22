//go:build windows

package main

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")
	gdi32    = syscall.NewLazyDLL("gdi32.dll")
	comdlg32 = syscall.NewLazyDLL("comdlg32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")

	procRegisterClassExW   = user32.NewProc("RegisterClassExW")
	procCreateWindowExW    = user32.NewProc("CreateWindowExW")
	procDefWindowProcW     = user32.NewProc("DefWindowProcW")
	procShowWindow         = user32.NewProc("ShowWindow")
	procUpdateWindow       = user32.NewProc("UpdateWindow")
	procGetMessageW        = user32.NewProc("GetMessageW")
	procTranslateMessage   = user32.NewProc("TranslateMessage")
	procDispatchMessageW   = user32.NewProc("DispatchMessageW")
	procIsDialogMessageW   = user32.NewProc("IsDialogMessageW")
	procPostQuitMessage    = user32.NewProc("PostQuitMessage")
	procPostMessageW       = user32.NewProc("PostMessageW")
	procSendMessageW       = user32.NewProc("SendMessageW")
	procSetWindowTextW     = user32.NewProc("SetWindowTextW")
	procGetWindowTextW     = user32.NewProc("GetWindowTextW")
	procGetWindowTextLenW  = user32.NewProc("GetWindowTextLengthW")
	procEnableWindow       = user32.NewProc("EnableWindow")
	procLoadCursorW        = user32.NewProc("LoadCursorW")
	procLoadIconW          = user32.NewProc("LoadIconW")
	procMessageBoxW        = user32.NewProc("MessageBoxW")
	procGetSystemMetrics   = user32.NewProc("GetSystemMetrics")
	procAdjustWindowRectEx = user32.NewProc("AdjustWindowRectEx")
	procBeginPaint         = user32.NewProc("BeginPaint")
	procEndPaint           = user32.NewProc("EndPaint")
	procFillRect           = user32.NewProc("FillRect")
	procSetBkMode          = gdi32.NewProc("SetBkMode")
	procSetTextColor       = gdi32.NewProc("SetTextColor")
	procCreateFontIndirect = gdi32.NewProc("CreateFontIndirectW")
	procCreateSolidBrush   = gdi32.NewProc("CreateSolidBrush")
	procDeleteObject       = gdi32.NewProc("DeleteObject")
	procGetModuleHandleW   = kernel32.NewProc("GetModuleHandleW")
	procGetOpenFileNameW   = comdlg32.NewProc("GetOpenFileNameW")
	procDragAcceptFiles    = shell32.NewProc("DragAcceptFiles")
	procDragQueryFileW     = shell32.NewProc("DragQueryFileW")
	procDragFinish         = shell32.NewProc("DragFinish")
	procDrawTextW          = user32.NewProc("DrawTextW")
	procSelectObject       = gdi32.NewProc("SelectObject")
)

const (
	wsOverlapped    = 0x00000000
	wsCaption       = 0x00C00000
	wsSysMenu       = 0x00080000
	wsMinimizeBox   = 0x00020000
	wsVisible       = 0x10000000
	wsChild         = 0x40000000
	wsTabStop       = 0x00010000
	wsBorder        = 0x00800000
	wsVScroll       = 0x00200000
	wsExClientEdge  = 0x00000200
	wsExAcceptFiles = 0x00000010

	bsPushButton    = 0x00000000
	bsDefPushButton = 0x00000001
	bsAutoCheckBox  = 0x00000003
	bsGroupBox      = 0x00000007
	bmGetCheck      = 0x00F0
	bmSetCheck      = 0x00F1
	bstChecked      = 1
	bstUnchecked    = 0

	esAutoHScroll   = 0x0080
	cbsDropDownList = 0x0003
	cbAddString     = 0x0143
	cbSetCurSel     = 0x014E
	cbGetCurSel     = 0x0147

	ssLeft = 0x0000

	swShow     = 5
	swMinimize = 6
	swRestore  = 9

	wmDestroy        = 0x0002
	wmPaint          = 0x000F
	wmClose          = 0x0010
	wmSetFont        = 0x0030
	wmCommand        = 0x0111
	wmCtlColorStatic = 0x0138
	wmDropFiles      = 0x0233
	wmApp            = 0x8000
	wmAppStatus      = wmApp + 1
	wmAppDone        = wmApp + 2
	wmAppStarted     = wmApp + 3

	idcArrow       = 32512
	idiApplication = 32512
	smCxScreen     = 0
	smCyScreen     = 1

	mbOk          = 0x00000000
	mbIconError   = 0x00000010
	mbIconWarning = 0x00000030
	mbIconInfo    = 0x00000040

	ofnFileMustExist = 0x00001000
	ofnPathMustExist = 0x00000800
	ofnNoChangeDir   = 0x00000008

	transparent = 1
	fwNormal    = 400
	fwBold      = 700
	defaultChar = 1
	dtLeft      = 0x0000
	dtVCenter   = 0x0004
	dtSingle    = 0x0020

	idTargetEdit     = 101
	idBrowseBtn      = 102
	idFindApexBtn    = 103
	idEngineCombo    = 104
	idAngleCombo     = 105
	idWindowCombo    = 106
	idChkGPU         = 107
	idChkThrottle    = 108
	idChkLowMem      = 109
	idChkUnlockFPS   = 110
	idChkAutoExit    = 111
	idStatusStatic   = 112
	idLaunchBtn      = 113
	idClearCacheBtn  = 114
	idStopServerBtn  = 115
)

type rect struct {
	Left, Top, Right, Bottom int32
}

type point struct {
	X, Y int32
}

type msg struct {
	HWnd    uintptr
	Message uint32
	WParam  uintptr
	LParam  uintptr
	Time    uint32
	Pt      point
}

type wndClassExW struct {
	CbSize        uint32
	Style         uint32
	LpfnWndProc   uintptr
	CbClsExtra    int32
	CbWndExtra    int32
	HInstance     uintptr
	HIcon         uintptr
	HCursor       uintptr
	HbrBackground uintptr
	LpszMenuName  *uint16
	LpszClassName *uint16
	HIconSm       uintptr
}

type openFileNameW struct {
	LStructSize       uint32
	HwndOwner         uintptr
	HInstance         uintptr
	LpstrFilter       *uint16
	LpstrCustomFilter *uint16
	NMaxCustFilter    uint32
	NFilterIndex      uint32
	LpstrFile         *uint16
	NMaxFile          uint32
	LpstrFileTitle    *uint16
	NMaxFileTitle     uint32
	LpstrInitialDir   *uint16
	LpstrTitle        *uint16
	Flags             uint32
	NFileOffset       uint16
	NFileExtension    uint16
	LpstrDefExt       *uint16
	LCustData         uintptr
	LpfnHook          uintptr
	LpTemplateName    *uint16
	PvReserved        uintptr
	DwReserved        uint32
	FlagsEx           uint32
}

type logFontW struct {
	LfHeight         int32
	LfWidth          int32
	LfEscapement     int32
	LfOrientation    int32
	LfWeight         int32
	LfItalic         byte
	LfUnderline      byte
	LfStrikeOut      byte
	LfCharSet        byte
	LfOutPrecision   byte
	LfClipPrecision  byte
	LfQuality        byte
	LfPitchAndFamily byte
	LfFaceName       [32]uint16
}

type paintStruct struct {
	HDC         uintptr
	FErase      int32
	RcPaint     rect
	FRestore    int32
	FIncUpdate  int32
	RgbReserved [32]byte
}

type guiApp struct {
	hwnd         uintptr
	hInst        uintptr
	fontNormal   uintptr
	fontBold     uintptr
	fontTitle    uintptr
	fontSub      uintptr
	brushBg      uintptr
	brushHeader  uintptr
	brushAccent  uintptr

	editTarget   uintptr
	comboEngine  uintptr
	comboAngle   uintptr
	comboWindow  uintptr
	chkGPU       uintptr
	chkThrottle  uintptr
	chkLowMem    uintptr
	chkUnlockFPS uintptr
	chkAutoExit  uintptr
	lblStatus    uintptr
	btnLaunch    uintptr
	btnClear     uintptr
	btnStop      uintptr

	cfg        Config
	running    bool
	statusMu   sync.Mutex
	statusText string
	activeSrv  *LocalServer
	srvMu      sync.Mutex
}

var (
	appState *guiApp

	engineItems = []struct {
		id    string
		label string
	}{
		{"auto", "자동 선택 (Edge 권장 · 초경량)"},
		{"edge", "Microsoft Edge (앱 모드)"},
		{"chrome", "Google Chrome (앱 모드)"},
		{"brave", "Brave (앱 모드)"},
		{"default", "기본 브라우저로 열기"},
	}

	angleItems = []struct {
		id    string
		label string
	}{
		{"d3d11", "Direct3D 11 (Windows 권장)"},
		{"default", "기본값 (Auto)"},
		{"vulkan", "Vulkan (실험적)"},
		{"gl", "OpenGL"},
	}

	windowItems = []struct {
		id    string
		label string
	}{
		{"1280x720", "1280 × 720 (HD · 최고 프레임)"},
		{"1600x900", "1600 × 900 (HD+)"},
		{"1920x1080", "1920 × 1080 (FHD)"},
		{"fullscreen", "전체화면 (Fullscreen)"},
	}
)

func u16(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(s)
	return p
}

func colorRef(r, g, b byte) uintptr {
	return uintptr(uint32(r) | (uint32(g) << 8) | (uint32(b) << 16))
}

func createFont(height int32, weight int32, face string) uintptr {
	var lf logFontW
	lf.LfHeight = height
	lf.LfWeight = weight
	lf.LfCharSet = defaultChar
	utf16Face, _ := syscall.UTF16FromString(face)
	for i := 0; i < len(utf16Face) && i < len(lf.LfFaceName); i++ {
		lf.LfFaceName[i] = utf16Face[i]
	}
	h, _, _ := procCreateFontIndirect.Call(uintptr(unsafe.Pointer(&lf)))
	return h
}

func makeCtrl(parent uintptr, className, text string, style, exStyle uint32, x, y, w, h int32, id uintptr, font uintptr) uintptr {
	hwnd, _, _ := procCreateWindowExW.Call(
		uintptr(exStyle),
		uintptr(unsafe.Pointer(u16(className))),
		uintptr(unsafe.Pointer(u16(text))),
		uintptr(style),
		uintptr(x), uintptr(y), uintptr(w), uintptr(h),
		parent,
		id,
		appState.hInst,
		0,
	)
	if font != 0 && hwnd != 0 {
		procSendMessageW.Call(hwnd, wmSetFont, font, 1)
	}
	return hwnd
}

func getCtrlText(hwnd uintptr) string {
	n, _, _ := procGetWindowTextLenW.Call(hwnd)
	if n == 0 {
		return ""
	}
	buf := make([]uint16, n+1)
	procGetWindowTextW.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	return syscall.UTF16ToString(buf)
}

func setCtrlText(hwnd uintptr, s string) {
	procSetWindowTextW.Call(hwnd, uintptr(unsafe.Pointer(u16(s))))
}

func getChecked(hwnd uintptr) bool {
	r, _, _ := procSendMessageW.Call(hwnd, bmGetCheck, 0, 0)
	return r == bstChecked
}

func setChecked(hwnd uintptr, v bool) {
	val := uintptr(bstUnchecked)
	if v {
		val = uintptr(bstChecked)
	}
	procSendMessageW.Call(hwnd, bmSetCheck, val, 0)
}

func setStatusAsync(text string) {
	if appState == nil {
		return
	}
	appState.statusMu.Lock()
	appState.statusText = text
	appState.statusMu.Unlock()
	procPostMessageW.Call(appState.hwnd, wmAppStatus, 0, 0)
}

func (a *guiApp) collectConfig() Config {
	cfg := a.cfg
	cfg.TargetHTML = strings.TrimSpace(getCtrlText(a.editTarget))

	if idx, _, _ := procSendMessageW.Call(a.comboEngine, cbGetCurSel, 0, 0); int(idx) >= 0 && int(idx) < len(engineItems) {
		cfg.Engine = engineItems[idx].id
	}
	if idx, _, _ := procSendMessageW.Call(a.comboAngle, cbGetCurSel, 0, 0); int(idx) >= 0 && int(idx) < len(angleItems) {
		cfg.Angle = angleItems[idx].id
	}
	if idx, _, _ := procSendMessageW.Call(a.comboWindow, cbGetCurSel, 0, 0); int(idx) >= 0 && int(idx) < len(windowItems) {
		cfg.WindowMode = windowItems[idx].id
	}

	cfg.GPUBoost = getChecked(a.chkGPU)
	cfg.AntiThrottle = getChecked(a.chkThrottle)
	cfg.LowMemory = getChecked(a.chkLowMem)
	cfg.UnlockFPS = getChecked(a.chkUnlockFPS)
	cfg.AutoExitServer = getChecked(a.chkAutoExit)
	return cfg
}

func (a *guiApp) browseHTML() {
	fileBuf := make([]uint16, 1024)
	filter := "HTML 파일 (*.html;*.htm)\x00*.html;*.htm\x00모든 파일 (*.*)\x00*.*\x00\x00"
	filterUTF16 := utf16.Encode([]rune(filter))
	var ofn openFileNameW
	ofn.LStructSize = uint32(unsafe.Sizeof(ofn))
	ofn.HwndOwner = a.hwnd
	ofn.LpstrFilter = &filterUTF16[0]
	ofn.NFilterIndex = 1
	ofn.LpstrFile = &fileBuf[0]
	ofn.NMaxFile = uint32(len(fileBuf))
	ofn.LpstrTitle = u16("열기할 HTML 파일 선택")
	ofn.Flags = ofnFileMustExist | ofnPathMustExist | ofnNoChangeDir

	cur := strings.TrimSpace(getCtrlText(a.editTarget))
	if cur != "" {
		dir := filepath.Dir(cur)
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			ofn.LpstrInitialDir = u16(dir)
		}
	}

	r, _, _ := procGetOpenFileNameW.Call(uintptr(unsafe.Pointer(&ofn)))
	if r != 0 {
		chosen := syscall.UTF16ToString(fileBuf)
		setCtrlText(a.editTarget, chosen)
		setStatusAsync("선택됨: " + filepath.Base(chosen))
	}
}

func (a *guiApp) setRunningUI(running bool) {
	a.running = running
	en := uintptr(1)
	if running {
		en = 0
	}
	procEnableWindow.Call(a.btnLaunch, en)
	procEnableWindow.Call(a.btnClear, en)
	a.srvMu.Lock()
	hasSrv := a.activeSrv != nil && !a.activeSrv.reused
	a.srvMu.Unlock()
	if hasSrv {
		procEnableWindow.Call(a.btnStop, 1)
	} else {
		procEnableWindow.Call(a.btnStop, 0)
	}
}

func (a *guiApp) startLaunch() {
	if a.running {
		return
	}
	cfg := a.collectConfig()
	_ = saveConfig(cfg)
	a.cfg = cfg

	target := strings.TrimSpace(cfg.TargetHTML)
	if target == "" {
		target = defaultApexURL
		cfg.TargetHTML = target
	}

	// Stop any previous owned server before starting a new launch.
	a.stopActiveServer()

	if isWebURL(target) {
		a.setRunningUI(true)
		setStatusAsync("웹 모드 실행 중 (로컬 서버 불필요)...")

		go func() {
			cmd, eng, err := launchAppWindow(cfg, target)
			if err != nil {
				setStatusAsync("실행 실패: " + err.Error())
				procPostMessageW.Call(a.hwnd, wmAppDone, 0, 0)
				return
			}
			setStatusAsync(fmt.Sprintf("실행 중 (웹): %s · %s", eng.Name, target))
			procPostMessageW.Call(a.hwnd, wmAppStarted, 0, 0)
			if eng.ID == "default" {
				procPostMessageW.Call(a.hwnd, wmAppDone, 1, 0)
				return
			}
			_ = cmd.Wait()
			setStatusAsync("게임 종료됨 · 메모리 정리 완료")
			procPostMessageW.Call(a.hwnd, wmAppDone, 2, 0)
		}()
		return
	}

	rootDir, startPath, isApex, err := resolveTarget(target)
	if err != nil {
		procMessageBoxW.Call(a.hwnd, uintptr(unsafe.Pointer(u16("HTML 파일 또는 URL을 찾을 수 없습니다.\nhttps:// 주소 입력, 'APEX 웹' 버튼, 또는 파일을 창으로 드래그하세요."))), uintptr(unsafe.Pointer(u16("APEX HTML Loader"))), mbOk|mbIconWarning)
		return
	}

	a.setRunningUI(true)
	setStatusAsync("로컬 초경량 서버 시작 중...")

	go func() {
		srv, err := startLocalServer(rootDir, cfg.Port, isApex)
		if err != nil {
			setStatusAsync("서버 오류: " + err.Error())
			procPostMessageW.Call(a.hwnd, wmAppDone, 0, 0)
			return
		}
		a.srvMu.Lock()
		a.activeSrv = srv
		a.srvMu.Unlock()

		url := srv.URLFor(startPath)
		cmd, eng, err := launchAppWindow(cfg, url)
		if err != nil {
			srv.Close()
			a.srvMu.Lock()
			if a.activeSrv == srv {
				a.activeSrv = nil
			}
			a.srvMu.Unlock()
			setStatusAsync("실행 실패: " + err.Error())
			procPostMessageW.Call(a.hwnd, wmAppDone, 0, 0)
			return
		}

		modeLabel := "일반 HTML"
		if isApex {
			modeLabel = "세이브 자동 연동"
		}
		if srv.reused {
			modeLabel = "기존 서버 연결"
		}
		setStatusAsync(fmt.Sprintf("실행 중: %s · %s (%s)", eng.Name, url, modeLabel))
		procPostMessageW.Call(a.hwnd, wmAppStarted, 0, 0)

		if eng.ID == "default" {
			// Default browser returns immediately after handing off the URL.
			setStatusAsync(fmt.Sprintf("서버 실행 중: %s (%s) — 창을 닫으면 종료", url, modeLabel))
			procPostMessageW.Call(a.hwnd, wmAppDone, 1, 0)
			return
		}

		_ = cmd.Wait()

		if cfg.AutoExitServer {
			srv.Close()
			a.srvMu.Lock()
			if a.activeSrv == srv {
				a.activeSrv = nil
			}
			a.srvMu.Unlock()
			setStatusAsync("게임 종료됨 · 로컬 서버 자동 정리 완료 (RAM 0MB)")
		} else {
			setStatusAsync(fmt.Sprintf("게임 창 닫힘 · 서버 유지 중: %s", url))
		}
		procPostMessageW.Call(a.hwnd, wmAppDone, 2, 0)
	}()
}

func (a *guiApp) stopActiveServer() {
	a.srvMu.Lock()
	srv := a.activeSrv
	a.activeSrv = nil
	a.srvMu.Unlock()
	if srv != nil && !srv.reused {
		srv.Close()
		setStatusAsync("로컬 서버가 중지되었습니다.")
	}
	procEnableWindow.Call(a.btnStop, 0)
}

func (a *guiApp) onDropFiles(hDrop uintptr) {
	defer procDragFinish.Call(hDrop)
	n, _, _ := procDragQueryFileW.Call(hDrop, 0xFFFFFFFF, 0, 0)
	if n == 0 {
		return
	}
	sz, _, _ := procDragQueryFileW.Call(hDrop, 0, 0, 0)
	buf := make([]uint16, sz+1)
	procDragQueryFileW.Call(hDrop, 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	dropped := syscall.UTF16ToString(buf)
	if dropped != "" {
		setCtrlText(a.editTarget, dropped)
		setStatusAsync("드래그됨: " + filepath.Base(dropped))
	}
}

func wndProc(hwnd uintptr, umsg uint32, wParam, lParam uintptr) uintptr {
	a := appState
	if a == nil {
		r, _, _ := procDefWindowProcW.Call(hwnd, uintptr(umsg), wParam, lParam)
		return r
	}

	switch umsg {
	case wmPaint:
		var ps paintStruct
		hdc, _, _ := procBeginPaint.Call(hwnd, uintptr(unsafe.Pointer(&ps)))
		hdrRect := rect{0, 0, 520, 62}
		procFillRect.Call(hdc, uintptr(unsafe.Pointer(&hdrRect)), a.brushHeader)
		accentRect := rect{0, 62, 520, 65}
		procFillRect.Call(hdc, uintptr(unsafe.Pointer(&accentRect)), a.brushAccent)

		procSetBkMode.Call(hdc, transparent)
		oldFont, _, _ := procSelectObject.Call(hdc, a.fontTitle)
		procSetTextColor.Call(hdc, colorRef(248, 250, 252))
		rTitle := rect{18, 10, 500, 36}
		procDrawTextW.Call(hdc, uintptr(unsafe.Pointer(u16("APEX HTML Loader"))), ^uintptr(0), uintptr(unsafe.Pointer(&rTitle)), dtLeft|dtSingle|dtVCenter)

		procSelectObject.Call(hdc, a.fontSub)
		procSetTextColor.Call(hdc, colorRef(148, 163, 184))
		rSub := rect{18, 36, 500, 56}
		procDrawTextW.Call(hdc, uintptr(unsafe.Pointer(u16("초경량 게임·HTML 전용 로더 · 인메모리 서버 · Chrome 렉 최적화"))), ^uintptr(0), uintptr(unsafe.Pointer(&rSub)), dtLeft|dtSingle|dtVCenter)

		procSelectObject.Call(hdc, oldFont)
		procEndPaint.Call(hwnd, uintptr(unsafe.Pointer(&ps)))
		return 0

	case wmCtlColorStatic:
		procSetBkMode.Call(wParam, transparent)
		if lParam == a.lblStatus {
			procSetTextColor.Call(wParam, colorRef(15, 118, 110))
		} else {
			procSetTextColor.Call(wParam, colorRef(30, 41, 59))
		}
		return a.brushBg

	case wmDropFiles:
		a.onDropFiles(wParam)
		return 0

	case wmAppStatus:
		a.statusMu.Lock()
		txt := a.statusText
		a.statusMu.Unlock()
		setCtrlText(a.lblStatus, txt)
		return 0

	case wmAppStarted:
		procShowWindow.Call(hwnd, swMinimize)
		a.srvMu.Lock()
		hasSrv := a.activeSrv != nil && !a.activeSrv.reused
		a.srvMu.Unlock()
		if hasSrv {
			procEnableWindow.Call(a.btnStop, 1)
		}
		return 0

	case wmAppDone:
		a.setRunningUI(false)
		if wParam == 2 {
			procShowWindow.Call(hwnd, swRestore)
		}
		return 0

	case wmCommand:
		id := wParam & 0xFFFF
		switch id {
		case idBrowseBtn:
			a.browseHTML()
		case idFindApexBtn:
			setCtrlText(a.editTarget, defaultApexURL)
			setStatusAsync("APEX CIRCUIT 웹 주소 설정됨: " + defaultApexURL)
		case idClearCacheBtn:
			if err := clearProfileCache(); err != nil {
				procMessageBoxW.Call(hwnd, uintptr(unsafe.Pointer(u16("캐시 정리 실패: "+err.Error()))), uintptr(unsafe.Pointer(u16("APEX HTML Loader"))), mbOk|mbIconError)
			} else {
				setStatusAsync("브라우저 임시 캐시가 정리되었습니다 (게임 세이브는 안전).")
			}
		case idStopServerBtn:
			a.stopActiveServer()
		case idLaunchBtn:
			a.startLaunch()
		}
		return 0

	case wmClose:
		cfg := a.collectConfig()
		_ = saveConfig(cfg)
		a.stopActiveServer()
		procPostQuitMessage.Call(0)
		return 0

	case wmDestroy:
		procPostQuitMessage.Call(0)
		return 0
	}

	r, _, _ := procDefWindowProcW.Call(hwnd, uintptr(umsg), wParam, lParam)
	return r
}

func runGUI(cfg Config) {
	runtime.LockOSThread()

	hInst, _, _ := procGetModuleHandleW.Call(0)
	className := u16("ApexHtmlLoaderWindowClass")
	cursor, _, _ := procLoadCursorW.Call(0, idcArrow)
	icon, _, _ := procLoadIconW.Call(0, idiApplication)
	brushBg, _, _ := procCreateSolidBrush.Call(colorRef(241, 245, 249))
	brushHeader, _, _ := procCreateSolidBrush.Call(colorRef(11, 17, 32))
	brushAccent, _, _ := procCreateSolidBrush.Call(colorRef(56, 189, 248))

	appState = &guiApp{
		hInst:       hInst,
		cfg:         cfg,
		brushBg:     brushBg,
		brushHeader: brushHeader,
		brushAccent: brushAccent,
		fontNormal:  createFont(-13, fwNormal, "Malgun Gothic"),
		fontBold:    createFont(-13, fwBold, "Malgun Gothic"),
		fontTitle:   createFont(-20, fwBold, "Malgun Gothic"),
		fontSub:     createFont(-12, fwNormal, "Malgun Gothic"),
	}

	var wc wndClassExW
	wc.CbSize = uint32(unsafe.Sizeof(wc))
	wc.LpfnWndProc = syscall.NewCallback(wndProc)
	wc.HInstance = hInst
	wc.HIcon = icon
	wc.HIconSm = icon
	wc.HCursor = cursor
	wc.HbrBackground = brushBg
	wc.LpszClassName = className
	procRegisterClassExW.Call(uintptr(unsafe.Pointer(&wc)))

	style := uint32(wsOverlapped | wsCaption | wsSysMenu | wsMinimizeBox | wsVisible)
	exStyle := uint32(wsExAcceptFiles)
	wr := rect{Left: 0, Top: 0, Right: 506, Bottom: 454}
	procAdjustWindowRectEx.Call(uintptr(unsafe.Pointer(&wr)), uintptr(style), 0, uintptr(exStyle))
	winW := wr.Right - wr.Left
	winH := wr.Bottom - wr.Top
	sw, _, _ := procGetSystemMetrics.Call(smCxScreen)
	sh, _, _ := procGetSystemMetrics.Call(smCyScreen)
	posX := (int32(sw) - winW) / 2
	posY := (int32(sh) - winH) / 2

	hwnd, _, _ := procCreateWindowExW.Call(
		uintptr(exStyle),
		uintptr(unsafe.Pointer(className)),
		uintptr(unsafe.Pointer(u16("APEX HTML Loader — 초경량 로더"))),
		uintptr(style),
		uintptr(posX), uintptr(posY), uintptr(winW), uintptr(winH),
		0, 0, hInst, 0,
	)
	appState.hwnd = hwnd
	procDragAcceptFiles.Call(hwnd, 1)

	initialTarget := strings.TrimSpace(cfg.TargetHTML)
	if initialTarget == "" {
		initialTarget = defaultApexURL
	}

	// Target HTML / URL section
	makeCtrl(hwnd, "STATIC", "실행할 웹 주소(URL) 또는 HTML 파일 (드래그 & 드롭 가능)", wsChild|wsVisible|ssLeft, 0, 18, 78, 390, 20, 0, appState.fontBold)
	appState.editTarget = makeCtrl(hwnd, "EDIT", initialTarget, wsChild|wsVisible|wsBorder|wsTabStop|esAutoHScroll, wsExClientEdge, 18, 100, 314, 26, idTargetEdit, appState.fontNormal)
	makeCtrl(hwnd, "BUTTON", "파일 선택...", wsChild|wsVisible|wsTabStop|bsPushButton, 0, 338, 99, 78, 28, idBrowseBtn, appState.fontNormal)
	makeCtrl(hwnd, "BUTTON", "APEX 웹", wsChild|wsVisible|wsTabStop|bsPushButton, 0, 420, 99, 68, 28, idFindApexBtn, appState.fontNormal)

	// Engine & Graphics section
	makeCtrl(hwnd, "BUTTON", "엔진 · 렌더링 설정", wsChild|wsVisible|bsGroupBox, 0, 18, 138, 470, 114, 0, appState.fontBold)

	makeCtrl(hwnd, "STATIC", "실행 엔진", wsChild|wsVisible|ssLeft, 0, 32, 166, 92, 20, 0, appState.fontNormal)
	appState.comboEngine = makeCtrl(hwnd, "COMBOBOX", "", wsChild|wsVisible|wsTabStop|wsVScroll|cbsDropDownList, 0, 130, 162, 342, 160, idEngineCombo, appState.fontNormal)
	selEng := 0
	for i, it := range engineItems {
		procSendMessageW.Call(appState.comboEngine, cbAddString, 0, uintptr(unsafe.Pointer(u16(it.label))))
		if it.id == cfg.Engine {
			selEng = i
		}
	}
	procSendMessageW.Call(appState.comboEngine, cbSetCurSel, uintptr(selEng), 0)

	makeCtrl(hwnd, "STATIC", "그래픽 백엔드", wsChild|wsVisible|ssLeft, 0, 32, 194, 92, 20, 0, appState.fontNormal)
	appState.comboAngle = makeCtrl(hwnd, "COMBOBOX", "", wsChild|wsVisible|wsTabStop|wsVScroll|cbsDropDownList, 0, 130, 190, 342, 160, idAngleCombo, appState.fontNormal)
	selAng := 0
	for i, it := range angleItems {
		procSendMessageW.Call(appState.comboAngle, cbAddString, 0, uintptr(unsafe.Pointer(u16(it.label))))
		if it.id == cfg.Angle {
			selAng = i
		}
	}
	procSendMessageW.Call(appState.comboAngle, cbSetCurSel, uintptr(selAng), 0)

	makeCtrl(hwnd, "STATIC", "창 크기", wsChild|wsVisible|ssLeft, 0, 32, 222, 92, 20, 0, appState.fontNormal)
	appState.comboWindow = makeCtrl(hwnd, "COMBOBOX", "", wsChild|wsVisible|wsTabStop|wsVScroll|cbsDropDownList, 0, 130, 218, 342, 160, idWindowCombo, appState.fontNormal)
	selWin := 0
	for i, it := range windowItems {
		procSendMessageW.Call(appState.comboWindow, cbAddString, 0, uintptr(unsafe.Pointer(u16(it.label))))
		if it.id == cfg.WindowMode {
			selWin = i
		}
	}
	procSendMessageW.Call(appState.comboWindow, cbSetCurSel, uintptr(selWin), 0)

	// Optimization flags section
	makeCtrl(hwnd, "BUTTON", "렉 최소화 최적화 옵션", wsChild|wsVisible|bsGroupBox, 0, 18, 260, 470, 110, 0, appState.fontBold)
	appState.chkGPU = makeCtrl(hwnd, "BUTTON", "GPU 가속 · 고성능 외장그래픽 강제 (WebGL 권장)", wsChild|wsVisible|wsTabStop|bsAutoCheckBox, 0, 32, 282, 440, 20, idChkGPU, appState.fontNormal)
	appState.chkThrottle = makeCtrl(hwnd, "BUTTON", "백그라운드 쓰로틀링 해제 · 확장/부가기능 완전 차단", wsChild|wsVisible|wsTabStop|bsAutoCheckBox, 0, 32, 304, 440, 20, idChkThrottle, appState.fontNormal)
	appState.chkLowMem = makeCtrl(hwnd, "BUTTON", "저사양 경량 메모리 모드 (노트북 · 구형 PC 추천)", wsChild|wsVisible|wsTabStop|bsAutoCheckBox, 0, 32, 326, 260, 20, idChkLowMem, appState.fontNormal)
	appState.chkUnlockFPS = makeCtrl(hwnd, "BUTTON", "프레임 제한 해제 (Unlock FPS)", wsChild|wsVisible|wsTabStop|bsAutoCheckBox, 0, 300, 326, 180, 20, idChkUnlockFPS, appState.fontNormal)
	appState.chkAutoExit = makeCtrl(hwnd, "BUTTON", "게임 창을 닫으면 로컬 서버 자동 종료 (메모리 회수)", wsChild|wsVisible|wsTabStop|bsAutoCheckBox, 0, 32, 346, 440, 20, idChkAutoExit, appState.fontNormal)

	setChecked(appState.chkGPU, cfg.GPUBoost)
	setChecked(appState.chkThrottle, cfg.AntiThrottle)
	setChecked(appState.chkLowMem, cfg.LowMemory)
	setChecked(appState.chkUnlockFPS, cfg.UnlockFPS)
	setChecked(appState.chkAutoExit, cfg.AutoExitServer)

	// Status + action buttons
	initStatus := "준비 완료 · 웹 주소(URL) 또는 HTML 파일을 실행하세요."
	if eng, err := resolveBrowserEngine(cfg.Engine); err == nil {
		if isWebURL(initialTarget) {
			initStatus = fmt.Sprintf("준비됨: %s · 웹 주소 직행 (로컬 서버 없음)", eng.Name)
		} else if initialTarget != "" {
			if _, _, isApex, e2 := resolveTarget(initialTarget); e2 == nil && isApex {
				initStatus = fmt.Sprintf("준비됨: %s · APEX 세이브 자동 연동", eng.Name)
			} else {
				initStatus = fmt.Sprintf("준비됨: %s", eng.Name)
			}
		} else {
			initStatus = fmt.Sprintf("감지된 엔진: %s", eng.Name)
		}
	}
	appState.lblStatus = makeCtrl(hwnd, "STATIC", initStatus, wsChild|wsVisible|ssLeft, 0, 20, 378, 466, 20, idStatusStatic, appState.fontNormal)

	appState.btnClear = makeCtrl(hwnd, "BUTTON", "임시 캐시 정리", wsChild|wsVisible|wsTabStop|bsPushButton, 0, 18, 402, 114, 34, idClearCacheBtn, appState.fontNormal)
	appState.btnStop = makeCtrl(hwnd, "BUTTON", "서버 중지", wsChild|wsVisible|wsTabStop|bsPushButton, 0, 138, 402, 86, 34, idStopServerBtn, appState.fontNormal)
	procEnableWindow.Call(appState.btnStop, 0)
	appState.btnLaunch = makeCtrl(hwnd, "BUTTON", "▶  지금 실행", wsChild|wsVisible|wsTabStop|bsDefPushButton, 0, 300, 400, 188, 38, idLaunchBtn, appState.fontBold)

	procShowWindow.Call(hwnd, swShow)
	procUpdateWindow.Call(hwnd)

	var m msg
	for {
		ret, _, _ := procGetMessageW.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(ret) <= 0 {
			break
		}
		isDlg, _, _ := procIsDialogMessageW.Call(hwnd, uintptr(unsafe.Pointer(&m)))
		if isDlg == 0 {
			procTranslateMessage.Call(uintptr(unsafe.Pointer(&m)))
			procDispatchMessageW.Call(uintptr(unsafe.Pointer(&m)))
		}
	}

	procDeleteObject.Call(appState.fontNormal)
	procDeleteObject.Call(appState.fontBold)
	procDeleteObject.Call(appState.fontTitle)
	procDeleteObject.Call(appState.fontSub)
	procDeleteObject.Call(appState.brushBg)
	procDeleteObject.Call(appState.brushHeader)
	procDeleteObject.Call(appState.brushAccent)
}
