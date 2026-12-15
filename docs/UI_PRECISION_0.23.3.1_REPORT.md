# 전투 UI 여백과 황혼의 여정

작업 기준은 `origin/main`의 `514ad2217e8e8ad3218507725134182a78ac6db8`(PR #72)이다. 명세 작성 후 v0.23.3이 병합되어 앱 표기를 **v0.23.3.1**로 정했다. 작업 브랜치는 `codex/v0.23.3.1-ui-precision-polish`다.

## 화면과 원인

- 손패 행이 카드 높이와 32px 제목 행 외에 실제 테두리와 안쪽 여백을 충분히 확보하지 못했다. `battleRefinement.css`, `portraitBattle.css`, `discard020.css`에서 행 높이 계산에 필요한 영역을 포함했다. 세로 화면의 카드 높이 상한 74/64/60px과 5·6장 전환을 유지했다. 844×390의 더미·버리기 조작 행 위아래에 3px씩 확보했다.
- 세로 화면의 자원창과 HP창은 상단 여백이 서로 달랐다. `portraitBattle.css`와 `golemClock.css`에서 같은 무대 중심선을 사용한다. `monsterArt.js`는 실제 몸체 기준선에 슬롯 높이의 5.5%를 적용하고 6~20px 사이로 제한한다. 좌우 경계 안에서 대기·피격 포즈와 타격 좌표가 같은 기준을 사용한다.
- `combat.js`에서 물음표를 없애고 ‘나의 룬’을 기존 도움말에 연결했다. `feedbackPolish.css`에서 제목 버튼의 포커스와 터치 영역을 정의했다. 모바일은 12px 제목 줄을 그대로 두고 실제 버튼을 28px로 확장해 첫 룬 슬롯 직전까지 탭할 수 있다. `visibleLayout.css`, `combatPolish0181.css`, `crossDeviceBattle0184.css`의 옛 버튼 규칙을 제거했다.
- `sceneAssets.js`, `progression.js`, `studentGuides.css`에서 패배 결과에만 ‘황혼의 여정’을 적용했다. [원본 PNG](../public/assets/defeat/background.png)는 제공 파일과 SHA-256이 같다. 세로 화면에서는 가방이 보이도록 배경의 가로 초점을 26%로 두었다.
- 앱 버전·변경 이력과 표시 검사를 갱신했다. 룬 버튼 두 검사의 대상은 새 제목으로 변경했고 이미지 목록에는 새 배경 1개를 추가했다. 원정 계약·문법·점수·카드·룬 수치·RNG·저장·랭킹·오디오·배포 설정 변경은 없다. 별도 개발용 메뉴 없이 CSS 변수로 여백을 조정할 수 있다.

## 전후 비교

Windows Chromium에서 동일 지정 상태로 일반전과 시간의 골렘전을 렌더링했다. 아래는 일반전의 CSS px 값이다. 손패 안쪽 여백은 패널 하단에서 테두리 두께와 가장 낮은 카드의 하단 좌표를 뺀 값이다. 화면 하단은 카드에서 가시 화면 끝까지의 거리다. 몬스터는 대기 중 실제 몸체로 측정해 소수점 차이가 있다.

| 화면 | 카드 높이 유지 | 손패 안쪽 전 → 후 | 화면 하단 후 | 세로 무대 발밑 전 → 후 |
|---|---:|---:|---:|---:|
| 1920×1080 | 187.2 | 14.7 → 17.2 | 28.2 | — |
| 1280×720 | 120.5 | 3 → 11 | 22 | — |
| 1180×820 | 96 | 0 → 8 | 16 | — |
| 820×1180 | 74 | 2 → 7 | 11 | 2.4 → 20.4 |
| 390×844 | 74 | 2 → 7 | 11 | 2.4 → 17 |
| 360×640 | 64 | 2 → 6 | 10 | 2.3 → 7.9 |
| 430×932 | 74 | 2 → 7 | 11 | 2.2 → 20.4 |
| 844×390 | 76 | 9 → 9 | 9 | — |
| 320×568 | 64 | 2 → 6 | 10 | 2.2 → 7.3 |
| 320×480 | 60 | 2 → 5 | 9 | 2.2 → 6.4 |

390×844에서 자원창과 HP창 중심이 무대 중심보다 각각 102.5px, 128.5px 높았다. 수정 후 일반전과 골렘전 모두 중심 오차가 1px 이내였다. 골렘 발밑은 2px에서 16.6px로 늘었다. 1920×1080에서는 기존 손패 영역 비율을 유지해 남은 공간이 기본 목표치보다 크다. 320×480에서는 긴 상태창의 기존 내부 스크롤을 유지한다.

**전후 캡처**는 각 쌍의 왼쪽이 기준 버전이고 오른쪽이 수정본이다.

- [PC](review/v0.23.3.1/desktop.jpg) · [태블릿](review/v0.23.3.1/tablet.jpg) · [390px 일반전과 골렘전](review/v0.23.3.1/portrait.jpg) · [작고 긴 세로 화면](review/v0.23.3.1/phone.jpg) · [가로 골렘전](review/v0.23.3.1/landscape.jpg)
- [패배 화면 PC](review/v0.23.3.1/defeat.jpg) · [패배 화면 모바일](review/v0.23.3.1/mobile-defeat.jpg). 모바일의 첫 두 장은 지정 기록이고 맨 오른쪽은 로컬 프로덕션 빌드에서 첫 전투를 실제로 패배한 결과다.

## 검사

아래 PASS 명령은 모두 종료 코드 0이다. 브라우저 검사는 로컬 Vite 서버에서 Playwright Chromium으로 실행했다.

| 결과 | 실행 명령 | 확인 내용 |
|---|---|---|
| PASS | `npm.cmd test` | 2,387 통과, 실패·건너뜀 0 |
| PASS | `npm.cmd run validate:data` | 4,705개 검사 |
| PASS | `npm.cmd run build` | 빌드 성공. 최소화 후 500kB 초과 청크 경고 |
| PASS | `git diff --check` | 공백 오류 없음 |
| PASS | `node tests/ui-precision02331-browser.mjs before` 및 `node tests/ui-precision02331-browser.mjs final` | 수정 전은 측정용. 최종 10개 화면 × 2종, 선택·버리기, 형태 변경, 겸용 카드 상세, 페이지, 룬 도움말·상세·순서·잠금, PC 키보드, 패배 화면 재도전 |
| PASS | `node tests/portable-polish-browser.mjs --section=B` | 844px 가로에서 가시 높이 310px, 조합대 1·8·9·12·16·24장, 룬·형태·선택 터치와 순서 변경 |
| PASS | `node tests/hand-pager0184-browser.mjs` | 손패 0·1·10·14장과 페이지 |
| PASS | `node tests/portrait-input0182-browser.mjs`, `node tests/portrait-input0233-browser.mjs` | 삽입·이동·맞교환·쉼표·취소 |
| PASS | `node tests/portrait-capacity0183-browser.mjs`, `node tests/portrait-combat0182-browser.mjs` | 긴 단어와 세로 전투 조작 |
| PASS | `node tests/service-picker0232-browser.mjs`, `node tests/reward-return0232-browser.mjs` | 상점 선택창과 보상·기록 복귀 |
| PASS | `node tests/panorama-mobile-browser.mjs --no-captures` | 모바일 전투·준비·복원·팝업 |
| PASS | `node tests/ordinary-attack02321-browser.mjs` | PC 3개 폭에서 실제 공격, 돌진·피격, 77 피해와 초과 피해 11 |
| PASS | `node .local-validation/v02331/production.mjs` (로컬 확인용) | `/SyntaxAtlas/`에서 새 원정 → 실습 건너뛰기 → 첫 전투 → 6턴 넘김 → 패배 → 같은 시드 재도전. 배경 HTTP 200 |

로컬 빌드에서 20px 하단 안전 영역을 모의 적용하고 390×844 → 844×390 → 390×725로 바꿨다. 카드와 가시 화면 끝 거리는 각각 31, 29, 31px였다. 기기 설치나 실제 주소창 변화는 이 측정에 포함되지 않는다.

**초기 실패와 수정** 0.18 계열의 휴대 기기 검사 B는 시작 시점 main과 이번 작업본 모두에서 1장짜리 `information`의 형태 버튼을 기다리다 종료됐다. 변경할 형태가 있어야 버튼이 생기므로 이 검사의 마지막 칸에 `be`를 지정하고, 각 길이에서 해당 최종 사본의 버튼을 직접 탭하도록 했다. 페이지·선택 유지 검사가 끝나면 이전 페이지로 돌아가 체크를 해제하고 버리기 모드 종료를 확인한 뒤 룬 순서를 바꾼다. 기존 명령 차단 규칙과 터치 크기 기준을 유지했다.

검사 작성 중 일반 카드에 없는 상세 버튼을 찾던 경우는 실제 겸용 카드로 확인했다. 마지막 페이지는 첫 페이지 수용량과 남은 사본 수로 검증한다. 초기 로컬 네트워크 가로채기가 캐시를 비활성화해 배경 요청을 두 번 관찰했다. 브라우저 캐시를 유지하고 외부 통신을 차단한 상태에서 다시 실행해 요청 1회를 확인했다.

**FAIL** 최종 실행 범위에 남은 실패 없음. **NOT RUN** iPhone·iPad·Android 실기기와 실제 PWA 설치, 다른 브라우저 엔진, 50전투 자연 완주, 운영 Firebase, 과거 독립 브라우저 검사 전체 실행(`copy-clarity`, `portable-polish` 전체 포함). 이 변경은 검토용 브랜치에서만 준비했으며 병합과 배포는 별도다.
