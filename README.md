# APEX CIRCUIT Mobile APK

`main` 브랜치를 바이너리 파일 없이 깔끔하게 유지하기 위한 모바일 APK 전용 배포 브랜치입니다.

- **다운로드**: `APEX-CIRCUIT-mobile-apk.zip` (압축 해제 시 `APEX-CIRCUIT-mobile.apk` 바로 포함)
- **기준 커밋 (`main`)**: `6fe3dc8`
- **패키지 / 버전**: `com.aistudio.apexcircuit.krmtxz` (`versionCode=1`, `versionName=1.0`, `minSdk=24`, `targetSdk=37`)
- **서명**: Debug V2 서명 (`CN=Android Debug, O=Android, C=US`, SHA-256 `e4104c75178df88f65ce880647f63d8dd975eb5a0f86b5cff432bf1a830135d3`)
- **SHA-256 (`APEX-CIRCUIT-mobile-apk.zip`)**: `8525c895606344f67fd12f97d5c14c225d8942f8eabf617f82386c83305a84b9`
- **SHA-256 (`APEX-CIRCUIT-mobile.apk`)**: `977aca80bf0d7702beb3dda0ccda0c4a323934ec3a7168a33e92791eac02152f`

## 포함 변경 사항
- **멀티터치 동시 입력 수정 (`47c376a`)**: 가속·조향 버튼을 누른 상태에서 시점·복귀·톱니바퀴 메뉴 버튼을 동시에 탭 가능
- **글자 없는 모터스포츠 터치 버튼 리디자인 (`6fe3dc8`)**:
  - 좌/우 조향: 비대칭 에어로 패들 + 외곽 LED 스트립 + 입체 방향 화살표(글자 제거)
  - 가속: 세로형 스포츠 페달 + 상단 더블 상승 셰브론 + CNC 슬롯 4단 그립 홈
  - 브레이크: 와이드 패드 + F1 상단 브레이크등 + 통풍 로터 & 캘리퍼 + 3단 트레드 리브
  - 사이드/드리프트: 수평 캡슐 + 유압 핸드브레이크 레버(누를 때 당겨짐) + 커브 타이어 스키드 자국

## 설치 안내
- 새로 서명된 Debug APK이므로 휴대폰에 기존 APEX CIRCUIT 앱이 설치되어 있다면 **기존 앱을 먼저 삭제한 뒤 설치**해 주세요.
- 기록 보존이 필요하면 설치 전 기존 앱의 `⚙️ 게임 설정 → 데이터`에서 JSON 백업을 권장합니다.
