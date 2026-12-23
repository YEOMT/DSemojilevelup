# Syntax Atlas 0.9.3 베타 · 문장 판정 검증

작업 시작 시 `origin/main`은 #81 `2b3875d40ccc3c68872ee9379b8c0ed8251c3d6d`와 같았다. 구현과 테스트 커밋은 [e99c665](https://github.com/YEOMT/SyntaxAtlas/commit/e99c665e6055c71917e456492a75433c02c9a75b)이다. 브랜치는 `codex/v0.9.3-grammar-fairness`이며 후속 커밋에는 문서와 증거만 담았다. 검증은 Windows, Node v24.19.0, 로컬 개발 서버와 `/SyntaxAtlas/` 빌드에서 했다.

## 학생에게 달라지는 점

- `I feel that people like books.`에서 people은 복수 주어다. person으로 바꾸라고 하지 않는다. `I feel that book.`은 한정사와 명사로 읽어 명사절 보너스가 없다.
- `I like the game that you want me to play.`에서 me는 want의 목적어이자 play의 의미상 주어다. play의 목적어 자리 하나만 game과 연결한다. 주절은 3형식이며 안쪽 5형식으로 주절 룬을 주지 않는다.
- `I know the book that she wants me to write.`의 write는 그대로 둔다. `to to write`라면 두 번째 to만 짚고 중복 카드를 득점에서 뺀다. 문제가 있는 연결을 통해 공략이나 룬 보너스를 얻지 못한다.

## 전후 비교

집중 표본은 의도적으로 기존 실패가 많은 문장을 골랐다. 아래 숫자를 일반 플레이 오류율로 해석할 수 없다. [148문장별 카드 형태·교정·위력·실제 피해 비교](focus.csv)와 [검사 단계별 종료 코드 및 9지역 근거](checks.json)를 함께 볼 수 있다.

| 검사 | #81 | 0.9.3 |
|---|---|---|
| 최초 정상 25 | FULL 10, ZERO 14, 감점 1 | FULL 25 |
| 내용절 50 | FULL 26, ZERO 18, 감점 6 | FULL 50 |
| 관계절 42 | FULL 12, ZERO 15, 감점 15 | FULL 42 |
| 의문사·기존 용법 18 | FULL 18 | FULL 18 |
| 경미한 오류 7 | ZERO 6, MINOR 1 | MINOR 7 |
| 잘못된 구조 6 | ZERO 5, FULL 1 | ZERO 4, MINOR 2 |
| 기대와 불일치 | 76/148 | 0/148 |
| 별도 9-1·9-5 | 6/10 실패 | 10/10 통과 |

- 명세의 정상문 135개에서 부당한 0점 47건과 감점 22건이 사라졌다. 9지역은 같은 5문장으로 두 전투를 검사했으므로 별도로 집계했다.
- **기존 4,054건**을 #81과 수정본에서 각각 파서와 실제 SUBMIT으로 실행했다. 양쪽 일치. 등록 4,053건 중 기대 FULL 3,452건, 감점 576건, #81에서 이미 인정한 대안 독해 5건, 의도한 ZERO 20건이다. 예상 밖 ZERO 0, CHECK 0. M00017의 about은 카드 풀 밖이라 OUT 1건이다. 4,054건의 전후 등급·상태·형태·주절·오류·교정·태그·위력·피해 차이는 각 0건이다.
- 원본 `qa/decisions.json` 13건을 그대로 적용했다. 기존 PART 기대 중 FULL로도 읽히는 M02975, M03135, M04027, M04032, M04038은 신규 예외가 아니다. 추가 면제나 원본 기대 변경은 없다. 경계 대조 56/56과 일반·빙정 × 자동·명시 선택 4/4도 통과했다.
- **동사** [어휘·의미·활용·허용 결합·정상/오류 예문](verbs.csv)에 구저장용 look을 포함한 동사 65개, 실물 형태 ID 323개, 전치사 차이 포함 결합 179행을 기록했다. 등록된 문형 집합과 예문 집합이 일치하는지 확인했다. 활용형은 모두 토큰을 생성했고, 문형별 정상문과 동사별 잘못된 활용을 대조했다. 모든 활용과 모든 목적어의 곱집합을 검증한 것은 아니다.
- 추가로 새 결합의 시제·조동사·다의어·절 생략과 내포, 다양한 주어·목적어·동사 조합을 검사했다. 내용절과 관계절 각각 정상·부분·잘못된 완전 인정 방지 예시를 5개 이상 추가했다. 새 단일 오류 17건은 오류 카드와 위치, 한 절만 감점, 정확한 수정 예문 및 재판정 FULL을 확인했다.

## 전투·기록

- 4-5에서 유효한 관계절만 보호막을 해제했다. 잘못된 원형, 이중 to, 중복 목적어로는 해제되지 않았다. 9지역에서 정상 명사절은 지역 배율 ×1.25가 한 번만 적용됐다. 9-5에서 목표 공격은 회복을 막고, 비목표 공격은 최대 1,000만큼 회복했다. 지정 상태의 `I feel what people think`는 9-1의 4경로에서 위력·피해 각 121, 별도 9-5에서는 202였다. `I feel that she is happy`는 9-5에서 395, 관계절 예문은 882이며 지역 배율이 없었다.
- [50전투 목표 검사](targets.csv) 254행은 1~47의 목표 예문 202개와 비목표 47개, 48~50의 실제 명령 재생 공격 5개다. 별도 #80 기록 경로는 50전투, 제출·정산 각 81회, 룬 발동 146회, 상점 6회로 종료했다. 지정 카드 검사와 기존 원정 명령 재생이며 새 시드 자연 완주율은 측정하지 않았다.
- 저장본은 과거 소스의 실제 작성기로 만든 QA 데이터다. #56·57·64·78·79·80·81과 현재 작성기에서 4가지씩 32개를 Chromium에서 복원했다. 기존 공격·편집 상태, DOM 사본과 영수증, 다음 공격의 명사절·위력·HP를 대조했다. [#79·80·81 혼합 기록](mixed.csv)에서는 이전 0점 영수증이 그대로였고 같은 문장의 다음 공격은 각각 FULL 395였다. 연출 중 재복원, 중복 제출·종료 거부, 과거 기록의 깊은 동등성까지 확인했다.
- #79·80·81 및 현재의 지정 원정은 각각 전투 1~50, 지역 보상 10회, 교체 취소 2회, 상점 6회, 골렘·수로·직조자·최종전·연출 복원을 검사했다. 보상 10,000시드와 100쌍 대조에서 기존 경제 정책을 유지했다. 과거 데이터 1,410항목은 앱 표기 차이만 있었다. 저장 실패와 롤백은 기존 자동 검사에 포함된다.

## 구현과 변경 범위

| 파일 | 목적 |
|---|---|
| `src/data/language/beta.js`, `index.js` | feel·read는 명시/생략된 that, like·teach는 명시적 that을 허용한다. teach 수신자 경로도 구분한다. 의미별 결합과 사전 설명을 추가하고 구버전 판정표를 분리했다. |
| `src/engine/grammar/parser.js`, `skyEvidence.js` | that을 실제 절·지시어로 구분하고 중첩 절과 등위 경계를 보존한다. 허용된 목적어+부정사 구문에서 선행사, 실제 주어와 공백을 소비한 하위 동사를 연결한다. 탐색 캐시에서도 의문·관계 공백을 분리한다. |
| `src/engine/grammar/credit.js` | 교정이 입증된 중복 to의 위치와 끊어진 연결을 표시한다. 교정 가정과 실제 공략 근거를 구분한다. |
| `src/data/betaPolicy.js`, `src/game/guidedTutorial.js`, `rewards.js`, `src/services/localStore.js` | 채점 적용 범위와 원정 경제를 분리했다. 정책 없음, 091, 092, 093 작성 기록은 각각 검증한다. 092부터의 지역 보스 보장과 이전 보상을 유지한다. |
| `package.json`, `package-lock.json`, `src/appVersion.js`, README, CHANGELOG | 표시 0.9.3 베타, 내부 0.90.3, 신규 공격 grading.093.v1. 기존 beta090.v1, 캠페인 0.14.0, 어휘 0.19.0과 저장 키를 유지했다. |
| `tests/beta093.test.js`, `beta093-compare.mjs`, `verbs091.test.js` | 실제 분석·교정·지역·보스·영수증과 동사표 검사. 신규 결합 4개를 추가하고 그 외 문형 검사는 유지했다. |
| `tests/beta09*.mjs` 중 생산 빌드·피드백·표시·복원·목표·버전 검사, `credit091-audit.mjs`, `classroom244.test.js`, `device-input.test.js`, `student-lessons022.test.js` | 현재 앱과 신규 제출의 정확한 버전 기대를 갱신하고 #81은 과거 작성기로 추가했다. 기존 피드백 표본은 유지하고 별도 옵션으로 신규 문장을 검사했다. |

문장 문자열·시드 분기, 신규 카드, 감점률 조정, 탐색 한도 변경, UI·아트·음향·조작·랭킹 변경은 없다. 절별 FULL 100, MINOR 80, LOCAL 65, FRAGMENT 40, ZERO 0 정책을 유지한다.

## 실제 처리 시간

동일한 Chromium 페이지에서 #81과 현재 소스를 교대로 호출했다. 각 유형·버전별 준비 12회 후 100회 측정했다. 표의 단위는 ms, 순서는 p50 / p95 / 최댓값이다. SUBMIT은 컨트롤러 호출 전체이며 화면 연출 대기 시간을 포함하지 않는다.

| 단어 수 | #81 분석 | 093 분석 | #81 제출 | 093 제출 |
|---|---|---|---|---|
| 12 | 2.8 / 4.1 / 5.5 | 3 / 4.4 / 10.9 | 11.4 / 13.8 / 18.7 | 11.3 / 15.4 / 20.4 |
| 22 | 8.3 / 14.3 / 18 | 8.3 / 12 / 17.4 | 37 / 46.1 / 58.7 | 36.3 / 42.8 / 50.7 |
| 23 | 8.1 / 13.1 / 16.6 | 7.5 / 11.1 / 23.4 | 39.5 / 47.5 / 59 | 37.9 / 52.2 / 69.3 |
| 24 | 7.8 / 10.9 / 17.2 | 7.3 / 11.5 / 16.4 | 39.2 / 46.1 / 51.4 | 38.9 / 46.6 / 51.9 |
| 24 중첩 초과 | 102 / 114.6 / 176 | 99.9 / 117.3 / 136.3 | 102.6 / 118.8 / 131 | 100.6 / 115.4 / 128.3 |

[13개 유형의 분포와 탐색량](performance.json)에서 양쪽 모두 일반 12, 22~24장 입력은 매번 처리했다. 깊이 초과는 양쪽 100/100회 거부했고, 별도 물리 카드 검사에서 무소모를 확인했다. 23장 제출 p95는 이번 측정에서 4.7ms 증가했다. 로컬 환경의 단일 측정이고 다른 브라우저 검사도 진행 중이어서 기기별 속도나 개선율을 보장하지 않는다.

## 화면과 조작

[브라우저 결과](browsers.json) · [휴대폰 세로](screens/390x844.png) · [휴대폰 가로](screens/568x320.png) · [태블릿](screens/1024x768.png) · [PC](screens/1366x768.png)

Windows Playwright에서 로컬 테스트용 카드로 배치·형태 선택·공격·감점·피격·기록 열기를 수행했다. Chromium 16가지 크기와 WebKit 4가지 크기에서 실제 강조 카드, 교정 문구, 절별 점수, 위력·실제 피해·남은 체력을 대조했다. 짧은 가로 화면에서 아래쪽 정보는 내부 스크롤로 확인한다. 390×844, 568×320, 1024×768, 1366×768의 프로덕션 미리보기에서도 저장 슬롯을 불러온 후 오프라인으로 공격해 교정 결과와 다음 전투 진입을 확인했다. 예를 들어 7번째 want를 wants로 안내하고, 주절과 부정사의 100%는 보존하며 해당 절만 80%로 처리했다. 위력 356과 실제 피해 77은 구분된다.

삽입·교체·드래그 취소·긴 조합대와 띠 표시는 Chromium 16화면 183개 동작, WebKit 5화면 75개 동작으로 검사했다. 별도 Chromium 전체화면 5개 미리보기, 4화면 룬 상세와 교체 취소, 사전 용법·조동사·다품사, QR과 설정의 0.9.3 베타 표기를 확인했다. 서비스 워커 등록은 0건이었다.

## 재현 명령 및 종료 코드

ZIP은 원본 그대로 별도로 풀었다. 아래에서 GAME은 저장소 절대 경로, KIT는 압축을 푼 루트, OUT은 비어 있는 결과 경로다. 과거 스냅샷은 `.local-validation/beta092/base번호`로 준비했다. #56 `1d18c15`, #57 `882e5c9`, #64 `5b762cf`, #78 `bbdf986`, #79 `28a24e3`, #80 `604eaa0`, #81 `2b3875d`의 `src shared tests package.json`을 사용했다. 압축본의 텍스트 CRLF를 LF로 맞춰 Git 객체와 대조한 결과 7개 버전에서 차이 0개였다. 과거 자료는 게임 소스에 복사하지 않는다.

```bash
# Git Bash에서 각 출력 경로는 실행마다 새로 만든다.
cd "$KIT"
bash qa/run.sh "$GAME" "$OUT/before" --quick
bash qa/run.sh "$GAME/.local-validation/beta092/base81" "$OUT/archive81"
bash qa/run.sh "$GAME" "$OUT/passed093"
```

| 실행 | 종료 코드와 결과 |
|---|---|
| 수정 전 quick, #81 정식 | 각각 1. 원본·확장·9지역 각각 15·61·6건 실패 재현. 기존 파서·제출·대조·경계·빙정은 모두 0 |
| 개발 중 정식 after | 1. M03055의 등위절 수 일치 오류를 무감점으로 오인. read의 무표지 내용절이 앞의 완성된 관계절과 뒤의 등위절을 삼키지 않도록 경계를 고쳤다. 독립 변형도 추가했다. |
| 수정 후 정식 final1 및 최종 passed093 | 각각 0. original, extended, stage9, parser, submit, verify, guards, frost의 여덟 단계 각각 0. stderr의 요약 및 JSONL 행 수 확인 |
| `npm.cmd ci --offline --no-audit --no-fund` | 0. 로컬 캐시 132패키지. @firebase/util과 protobufjs의 설치 스크립트 승인 경고 |
| `npm.cmd run validate:data` | 0. 4,705개 |
| `node --test tests/beta093.test.js` | 0. 7/7 |
| `npm.cmd test` | 0. 2,859 통과, 실패·건너뜀·취소 0 |
| `npm.cmd run build -- --base /SyntaxAtlas/` | 0. 500 kB 초과 청크와 플러그인 처리 시간 경고 |
| `git diff --check`, `git diff --cached --check` | 0 |

저장소에서 아래 명령을 개별 실행했다. 최종 성공한 항목의 종료 코드는 각각 0이다. DATA는 이번 실행기의 최종 결과 폴더이고 OLD는 `$KIT/prior092/prior091`이다. 로컬 전용으로 `VITE_HALL_FIRESTORE_ENABLED=false`, `SB_BASE_URL=http://127.0.0.1:5198/`을 사용했고 최종 소스를 새로 읽은 서버는 5199, 빌드 미리보기는 4173의 `/SyntaxAtlas/`였다.

```bash
node tests/verbs091.test.js --audit093
node tests/beta093-compare.mjs "$DATA"
node tests/beta092-targets.mjs
node tests/beta092-versions.mjs
node tests/beta092-economy.mjs
node tests/credit091-audit.mjs .local-validation/beta092/base79 "$OLD"
node tests/student091-expedition.mjs
node tests/student091-expedition.mjs --browser
node tests/student091-expedition.mjs --browser --resume-091
node "$OLD/qa/replay.mjs" "$GAME" --strict --review="$OLD/resolved-091.json" > "$OUT/old317.jsonl"
node "$OLD/qa/check-release.mjs" "$OUT/old317.jsonl"
node "$OLD/qa/scale.mjs" "$GAME" --strict
node "$OLD/prior/audit09/replay.mjs" "$GAME"
node "$OLD/prior/beta09/qa/run-grammar.mjs" "$GAME" --strict
node tests/beta092-restore.mjs
node tests/beta092-reward-browser.mjs
node tests/beta092-labels.mjs
node tests/beta092-browser.mjs
node tests/beta092-browser.mjs --webkit
node tests/beta092-browser.mjs --fullscreen
node tests/student-recovery022-browser.mjs
node tests/beta090-production.mjs
node tests/beta091-browser.mjs --production
node tests/beta091-browser.mjs --production --fairness
node tests/credit091-perf.mjs /.local-validation/beta092/base81
node tests/credit091-perf.mjs /.local-validation/beta092/base81 --boundaries
```

이전 문법 회귀는 317행 중 316개 등록 입력 통과, library 미등록 OUT 1개였다. 대조 2,700쌍, 이전 41건·266건에서 실패 0건이었다. 튜토리얼 중단·재개·건너뛰기 6개 흐름도 통과했다.

### 재시도 기록과 한계

- 첫 Git Bash 실행은 샌드박스 접근 제한으로 중단돼 로컬 실행 권한으로 다시 실행했다. 과거 스냅샷의 첫 바이트 비교는 Windows 줄바꿈까지 비교해 실패했다. 내용 대조는 텍스트의 줄바꿈만 정규화했다.
- 신규 문법 테스트의 첫 실행은 카드 인덱스 오기와 하늘섬 지급 기록 없는 테스트 설정 때문에 1로 종료했다. 실제 인덱스와 기존 skyBattle 준비 경로로 고친 뒤 재검증했다. 표시 검사는 미리보기 서버 준비 전, 사전 용법을 펼치기 전 각각 1로 종료했다. 서버를 열고 실제 용법 버튼을 먼저 눌러 확인했다.
- `node tests/beta091-browser.mjs`와 `node tests/beta091-browser.mjs --classroom`은 Chromium 각각 16·8화면 통과 뒤 WebKit에서 1로 끝났다. `--webkit`과 `--classroom --webkit`으로 분리해 같은 네 화면을 모두 통과했다(각 0).
- `node tests/beta091-browser.mjs --fairness`는 처음에 20화면 통과(0). 최종 소스에서 Chromium 16화면 통과 후 WebKit 1024×768에서 페이지 접근이 끊겨 종료 코드 1을 받았다. `--fairness --webkit` 재검사는 320×568과 568×320에서도 각각 1로 종료됐다. 로그에 따르면 탭은 완료됐고 `page.waitForFunction`에서 대상이 닫혔다. FINISH 여부를 확인하지 못한 해당 시도는 실패로 남긴다. 마지막에는 동일한 스크립트의 로컬 사본에 페이지 crash·close·콘솔 오류 관찰만 추가했다. `node .local-validation/beta093/webkit-check.mjs --fairness --webkit`은 4/4, 종료 0이었다. 네 화면 모두 공격 1회, 피격 1회, 남은 턴 5, 오류 카드 강조와 교정까지 확인했다. 단언·타임아웃·브라우저 옵션을 완화하지 않았다. 이전 종료의 원인은 특정하지 못했다. Windows WebKit에서 간헐적인 중단이 관찰됐으므로 학생 일괄 배포 전 실제 대상 브라우저에서 공격 후 기록 열기를 재확인하는 것을 권한다.

## 남은 한계와 복구

- `I like the game that you want me to.`처럼 독립 발화 밖에서 생략한 동사를 가져와야 하는 경우는 미지원이다. 이 입력만 주어지면 현재 ZERO다. 문맥이 있는 대화에서도 반드시 틀리다는 뜻은 아니다. 앞 문맥에서 임의의 동사를 만들거나 보너스를 부여하지 않는다.
- NOT RUN — 실물 iPhone·iPad·Android와 실제 Safari, 실제 제보자 파일, 새로운 시드의 자연 50전투 완주. 검증 환경에서 기기와 제보자 원본을 사용할 수 없어 Windows 브라우저와 과거 작성기의 합성 저장을 사용했다. 자연 완주는 기록 재생 및 지정 전투 검사와 구분했다.
- 운영 Firebase·랭킹 송신, main 병합, Pages 변경, 공개 배포는 수행하지 않았다. 저장 오류 시 현재 슬롯을 초기화하거나 확정된 공격을 재전송하지 않는다. 새 영수증을 이해하지 못하는 이전 앱으로 바로 되돌리면 불러오기에 실패할 수 있다. 원본 IndexedDB를 유지하고, 새 정책의 읽기·검증 경로를 지원하는 수정본으로 복구한 뒤 미완료 연출부터 재개한다.
