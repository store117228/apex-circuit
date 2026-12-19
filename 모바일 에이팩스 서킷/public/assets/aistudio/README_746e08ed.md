# APEX CIRCUIT

Three.js (`r147`) + 바닐라 JavaScript 기반의 **제로 빌드(Zero-Build) 3D 서킷 레이싱 & 드리프트 시뮬레이터**입니다.

## 주요 기능
- **13종 차량 & 구동방식별 물리**: `아반트N` (전륜 FF), 후륜(FR/MR/RR), 사륜(AWD) 구동방식별 언더/오버스티어 및 카운터스티어링 회복 특성 구현
- **B · 토크 벡터링 드리프트 물리**: 좁은각/중간각/큰각 3구간 슬립각 감속 포인트 및 키보드 조향 유지·자세 회복 지원
- **그립2 vs 드리프트2 AI 대결 모드**: 4대 동시 주행 및 40배속 5라운드 Best-Lap 최적화(진화형 파라미터 튜닝) 지원
- **실사 엔진음 & 팝콘(후적음) 오디오**: 다중 밴드 실사 엔진 루프 블렌딩 + 차량 성향별(`n_machinegun`, `v8_thunder`, `rotary_gunshot` 등) `"펑펑펑 / 퍽퍽퍽"` 후적음 구현

---

## 다른 PC에서 받아서 실행하기

별도의 빌드 도구(`npm`, Vite 등)가 필요 없습니다. 단, Web Audio 실사 MP3 샘플(`fetch`) 로드를 위해 로컬 HTTP 서버로 여는 것을 권장합니다.

```bash
git clone https://github.com/store117228/apex-circuit.git
cd apex-circuit
```

### Windows PowerShell로 실행 (별도 설치 불필요)
```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```
브라우저에서 `http://127.0.0.1:8765/` 접속

### 또는 Python 내장 서버 사용
```bash
python -m http.server 8765
```
브라우저에서 `http://127.0.0.1:8765/` 접속
