# 제주 어드벤쳐 (정복기) — 작업 파일

2026-12-14 기준. 프로토타입 v0.2 + 2단 지도 테스트.

## 파일
- `index.html`, `style.css`, `game.js`, `art.js`, `data.js` — 게임 본편 v0.2 (저장 키 `jejuAdventure.v2`)
- `map-test.html`, `map-test.js` — 섬 전체·마을 2단 지도 테스트
- `map-data.js` — 장 구역, 2~5장 임시 명소, 마을 14곳
- `jeju-coast.js` — 제주 해안선 (southkorea-maps, 통계청 2013 경계 단순화)
- `serve.ps1` — 로컬 개발 서버 (포트 8765)

## 집에서 이어서 하기
1. 이 파일들을 한 폴더(`jeju-adventure`)에 두기
2. PowerShell에서 그 폴더로 가서 `powershell -ExecutionPolicy Bypass -File serve.ps1`
3. 브라우저에서 http://localhost:8765 (게임), http://localhost:8765/map-test.html (지도)

빌드 도구 없음. Node·Python 필요 없음.

## 다음 할 일
- 지도 수정 (사용자 피드백 반영), 폰에서 핀치 확대 확인
- 테스트 지도를 게임 본편 지도 화면으로 합치기
- 프롤로그·1장 대본, 명소 13곳 1인칭 감상 문장
- 사장님 동의 → 일러스트 (표정 3종)
- HTTPS 배포 (GPS 현장 인증은 HTTPS에서만 동작)

## 문서
- 저장소 `docs/` 폴더: 기획서와 상세 기획 문서의 마크다운 사본 (claude.ai 원본에서 내보냄)
- 기획서: https://claude.ai/artifact/M8M9QCa7u4K9iLPNK4EmWh
- 상세 기획 0. 기초: https://claude.ai/artifact/3Y9dH1ggDX23d3etAqiCGM
- 발표 자료: https://claude.ai/artifact/RS9UBZSqduTW18QJ6kkHP4
