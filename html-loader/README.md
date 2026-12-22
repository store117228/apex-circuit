# APEX HTML Loader (초경량 게임·HTML 로더)

크롬(Chrome)으로 **APEX CIRCUIT**을 열 때 생기는 렉·프레임 드랍·메모리 낭비를 줄이기 위해 만든 **제로 의존성(Zero-Dependency) 초경량 HTML 로더**입니다.

---

## 왜 크롬보다 가벼운가요?

1. **브라우저 확장·탭·부가기능 완전 차단**
   - 일반 크롬은 열린 탭, 확장 프로그램, 동기화, 백그라운드 서비스, 사이드바 등을 공유합니다.
   - 이 로더는 **독립 프로필 + `--app` 전용 창 모드**로 실행해 탭·주소창·확장 프로그램이 없는 순수 게임 창처럼 띄웁니다.
2. **WebGL / GPU 최적화 플래그 자동 적용**
   - `--ignore-gpu-blocklist`, `--enable-webgl`, `--enable-gpu-rasterization`, `--enable-zero-copy`, `--force_high_performance_gpu`, `--use-angle=d3d11`
   - `--disable-renderer-backgrounding`, `--disable-background-timer-throttling`, `--disable-backgrounding-occluded-windows`
   - 선택 옵션으로 **저사양 경량 메모리 모드**, **프레임 제한 해제(Unlock FPS)**, **전체화면** 지원
3. **PowerShell 서버(`serve.ps1`) 대신 초고속 인메모리 Go HTTP 서버 내장**
   - 기존 `serve.ps1`의 PowerShell 프로세스(~60~100MB RAM)와 매 요청 디스크 읽기를 없애고, 정적 파일을 RAM에 캐싱(ETag/304 지원)하여 즉시 서빙합니다.
   - `127.0.0.1:8765` 및 `/api/ping`, `/api/save` (`save/apex_save.json` + `.bak.json` 자동 백업)를 **100% 동일하게 호환**하므로 기존 크롬/엣지 기록·세팅이 그대로 공유됩니다.
   - 게임 창을 닫으면 로컬 서버도 자동으로 종료되어 백그라운드에 메모리가 남지 않습니다.

---

## 사용 방법 (Windows)

### 1) 기본 실행 (GUI)
- `ApexHtmlLoader.exe` 를 더블클릭합니다.
- 주변 폴더의 **APEX CIRCUIT** (`index.html` + `js/save-sync.js`)을 자동으로 감지합니다.
- 원하는 경우 **다른 아무 `.html` 파일이나 폴더**를 창으로 **드래그 & 드롭**하거나 `파일 선택...` 버튼으로 열 수 있습니다.
- `▶ 지금 실행` 을 누르면 게임 창이 열리고, 로더 창은 자동으로 최소화됩니다.

### 2) GUI 없이 한 번에 바로 실행
- `APEX_초경량_바로실행.bat` 을 더블클릭하거나,
- `.html` 파일을 `ApexHtmlLoader.exe` 아이콘 위로 드래그 & 드롭하면 즉시 실행됩니다.

### 3) 추천 옵션 (렉이 심한 노트북/저사양 PC)
- **실행 엔진**: `자동 선택 (Edge 권장 · 초경량)`
- **그래픽 백엔드**: `Direct3D 11 (Windows 권장)`
- **창 크기**: `1280 × 720 (HD · 최고 프레임)`
- 체크박스:
  - `[x] GPU 가속 · 고성능 외장그래픽 강제`
  - `[x] 백그라운드 쓰로틀링 해제 · 확장/부가기능 완전 차단`
  - `[x] 저사양 경량 메모리 모드` (RAM이 부족하거나 구형 PC일 때 체크)
  - 게임 안 우측 상단 **저사양 모드(🔋)** 를 함께 켜면 더욱 부드럽습니다.

---

## CLI 옵션

```powershell
# GUI 없이 APEX CIRCUIT 즉시 실행
.\ApexHtmlLoader.exe --apex

# 특정 HTML 파일을 전체화면 + 프레임 제한 해제로 실행
.\ApexHtmlLoader.exe --file "C:\경로\index.html" --fullscreen --unlock-fps

# 로컬 초경량 HTTP 서버만 실행 (serve.ps1 대체용)
.\ApexHtmlLoader.exe --server-only --port 8765

# 임시 브라우저 캐시 비우기 (save/apex_save.json 세이브 파일은 절대 건드리지 않음)
.\ApexHtmlLoader.exe --clear-cache
```

설정은 실행 파일 옆 `loader.json` 에 자동 저장됩니다.

---

## 직접 빌드하기 (Go 1.24+)

```bash
chmod +x build.sh
./build.sh
```

Windows 64비트용 단일 실행 파일(`ApexHtmlLoader.exe`)이 외부 DLL 없이 생성됩니다.
