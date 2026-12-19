APEX CIRCUIT - Modular Fascia Assets Folder
=============================================
헤드라이트 / 후미등 / 전면 그릴 / 에어인테이크용 커스텀 PNG 이미지 교체 폴더입니다.

1. 기본 동작:
   js/car-fascia-assets.js가 512x256 고해상도 광학 텍스처(색상 + 발광맵)를 자동 생성해
   1장의 경량 곡면 메쉬로 조립합니다. (별도 PNG 파일이 없어도 404 오류 없이 동작)

2. 커스텀 PNG 교체 방법:
   1) 원하는 PNG 파일(권장 512x256 RGBA, 좌측=차량 안쪽, 우측=차량 바깥쪽)을 이 폴더에 저장합니다.
      예) assets/fascia/gtr_headlight.png, assets/fascia/gtr_headlight_emissive.png
   2) js/car-fascia-assets.js 상단 EXTERNAL_OVERRIDES의 해당 항목에 경로 문자열을 지정합니다.
      예) headlight: 'assets/fascia/gtr_headlight.png'
