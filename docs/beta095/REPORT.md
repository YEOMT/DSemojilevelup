# Syntax Atlas 0.9.5 베타 검증 보고서

기준은 `origin/main`의 #83 병합본 `c7bd056ec3817019b2672d8acd4d129e272f86cd`이다. 착수 시 로컬은 한 커밋 뒤였고 미커밋 변경은 없었다. 구현 커밋은 `197961385b3de9ed90fc52777dc5cdf73e29a260`이다. 앱은 0.90.5, 표시명은 0.9.5 베타, 캠페인은 0.14.0이다. Windows 10.0.26300, Node 24.19.0, Playwright 1.51.1에서 실행했다.

**검토 결론**  두 난이도 모두 새 원정에서 정상 명령으로 완주했다. 고정 문법 검사와 전투 진입 검사는 모두 일치한다. 공격 재생 계획은 B 시안의 범위에 들지만 이 환경의 실측 재생 시간은 목표를 초과했다. 현장 기기의 성능 및 청취 확인과 새 공용 랭킹 경로의 운영 검토가 남았다.

## 문법과 전투를 나누어 검수한 결과

[402행 전후 대조](grades.csv) · [13개 보스별 실제 진입값](bosses.json) · [목표 문법과 대조군 254행](targets.csv)

첨부 원본의 `qa/check.mjs`, `qa/entry.mjs`를 변경 없이 사용했다. 표의 base는 과거 판정 재현이며 고쳐야 할 오판을 포함한다. D1, D2는 각 난이도를 뜻한다.

| 실행판 | 제출 일치 | 진입 일치 | FULL | MINOR | FRAGMENT | ZERO |
|---|---:|---:|---:|---:|---:|---:|
| #83 관찰 재현 |402/402|13/13|310|20|1|71|
| 0.9.5 D1 |402/402|13/13|379|14|1|8|
| 0.9.5 D2 |402/402|13/13|379|14|1|8|

- 353개 고유 문장을 402개 전투 조건에서 제출했다. 등급은 72행이 바뀌었다. 두 난이도의 등급·문형·오류·태그 불일치는 0건이다. 목표 보너스와 실제 피해는 별도로 대조했다.
- 조건절 순서 28쌍과 진행형 결과절 8건, 조건절 도치, 수여동사 80건, 소요 시간 72건과 사람 명사구 3건, 의문사 부정사, 수량 최상급, 절의 연결과 관계절 근거를 검사했다. 입력 문장 대조표는 엔진에 넣지 않았다.
- C242는 수량 최상급의 명사구로, C252는 동사의 수여 용법이 허용한 전치사의 빈자리로 판정한다. 같은 자리에 목적어가 중복된 C259는 0점이다. 끝에 접속사만 붙은 C369는 미완성이다. 사람과 기간 명사구를 독립 검사해 일반 목적어를 임의의 4형식으로 만들지 않는다.
- `tests/beta095-grammar.test.js`는 조건절·결과절 순서 변경, 어휘 교체, 대조 오답과 과거 정책 등 11개 추가 검사를 통과했다. 구 원정의 새 제출에는 지원 범위 안에서 `grading.095.v1`을 사용한다. 저장한 공격은 원래 등급·수치·사본을 사용한다.

### 보스와 원정 상태

|전투|D1 HP|D2 HP|검사한 차이|
|---|---:|---:|---|
|3 초원|400|400|기존 규칙|
|7 항구|650|800|미해제 시 감소 50% / 75%, D1 첫 손패 안전 교환 최대 한 장|
|12 골렘|630|780|부위당 210 / 260, 초과 피해 이월 없음|
|17 문지기|1,000|1,000|D1은 유효한 기능어 사용도 인정, D2는 절 연결|
|22 스핑크스|1,300|1,300|공략 가능한 경로를 남기며 최대 1 / 2장 봉인|
|27 사슴|1,600|1,600|빙결핵 4 / 5개|
|32 잿불룡|1,900|2,100|먼지 5 / 7장, 첫 손패에는 최대 한 장|
|37 수문장|2,200|2,200|주격·목적격을 전투 내 누적 / 한 문장에서 동시 충족|
|42 도서관장|3,000|3,000|턴 종료 회복 상한 600 / 1,000|
|47 직조자|4,500|5,000|예견과 두 실 유지|
|48 Surface|4,500|5,000|두 과제, 회복 400과 최대 HP 제한|
|49 Deep|5,400|6,000|룬 봉인과 해방 유지|
|50 Universal|9,000|10,000|추가 기믹 없음|

새 원정에는 `boss.095.v1`과 난이도를 고정한다. 과거 원정의 숫자 1은 과거 정책으로 처리한다. 난이도 2는 해당 프로필의 정상 완주 증거로만 열린다. 이미 생성된 난이도 2 세이브는 신규 해금과 구별해 복원한다.

| 통합 검사 | 결과 | 근거 |
|---|---|---|
|T01–02|PASS|프로필 전환, 신규·구 완주·미완주·연습 구분, 네 어휘 모드와 두 난이도 시드 재현, 조작된 선택 거부|
|T03–04|PASS|50전 생성과 13보스 대조. 초급 class-harbor-0~199에서 D1은 160회 한 장 교환, 40회 유지. D2는 200회 모두 원래 순서. 카드 사본·기본 경로·RNG 보존과 재호출 불변 확인|
|T05–07|PASS|골렘 부위·시제, 기능어 19종과 생략·오류 대조, 이중 봉인·교환·복원. 두 브라우저에서 봉인 클릭·터치·키보드·드래그·실행 취소 검증|
|T08–10|PASS|마지막 핵과 두 as 사본, 먼지 제거·비늘, 관계절 양방향·중복·동시·첫 증거 저장 및 변조 거부|
|T11–13|PASS|회복 차단·사망 우선, 예견·조건 분사, 최종 상점·세 페이즈 복원과 중복 정산 거부|
|T14|PASS|이전 작성기와 현재 작성기 10종 × 4건을 Chromium, WebKit 각 40/40 복원. 옛 공격·신규 공격 혼합, 중복, 용량 부족과 트랜잭션 중단 확인|
|T15|PASS 로컬|기기 기록, 난이도별 개인 최고·동의·오프라인·UID·대기열·부분 권한 거부. [에뮬레이터 14개 흐름](rules.json)|
|T16|PASS 자동화|1·1.5·2배속, 표시 줄이기·효과 끄기·음소거, 숨김 및 타격 중 취소, 두 방향 회전과 소리 복구|
|T17|PASS|[발동 74건](fx/runes.json). 19종 점수 × 3레벨, 5종 자원 × 3레벨, 골드 2건. 색상·문양·도착점·사본·레벨과 미발동 대조|
|T18|PASS 기능, 성능 주의|[공격 29건](fx/attacks.json). 24장과 4슬롯에서 56개 이벤트와 27회 룬 반응, 연속 20회 종료 후 잔여 음원·효과·잠금 없음|

### 실제 명령 경로와 지정 상태

`node tests/beta095-journey.mjs`로 초급 시드 `school-wednesday`를 두 번 플레이했다. [D1 입력](../../tests/fixtures/journey095-1.txt)으로 완주한 프로필을 그대로 [D2 입력](../../tests/fixtures/journey095-2.txt)에 사용했다. 입력을 찾을 때 더미를 확인하고 대안을 시험했다. 최종 재생에는 덱·HP·턴·보상·전투 위치를 주입하지 않았다. 각 행은 한 전투이며 등호 뒤의 위력과 HP 감소는 비교용이다. 자동 입력 한 시드로 학생 승률을 추정할 수 없다.

|경로|승리|FULL 제출|교환|준비|운영 사용|상점 방문|50전 위력 / 실제 피해|
|---|---:|---:|---:|---:|---:|---:|---:|
|D1|50|61|77|67|35|6|29,000 / 9,000|
|D2|50|66|86|76|21|6|18,196 / 10,000|

두 경로에서 실제 연마와 제거, 7전 장막 해제, 47전 두 실 동시 해제, 48전 회복 400, 49전 두 룬 해방을 확인했다. 48~50전에서 JSON 왕복 및 RESUME_RUN 결과를 원본과 대조했다. IndexedDB 복원은 별도의 브라우저 검사다.

다음은 새 항구 보스에 연마 없는 카드를 지정한 계산·재생 검증이다. 왼쪽 수치는 실제 피해, 오른쪽은 남은 HP다.

|공격|D1|D2|
|---|---:|---:|
|I give a book to you.|108 / 542|54 / 746|
|I give you a book.|261 / 389|261 / 539|
|I make you a gift.|275 / 375|275 / 525|
|4형식과 토파즈|443 / 207|443 / 357|
|4형식과 토파즈·다이아몬드|650 / 0, 초과 148|798 / 2|

## 화면, 타격 및 소리

[PC 처치 영상](fx/harbor-1366.webm) · [휴대폰 생존 영상](fx/harbor-390.webm) · [PC 연속 프레임](fx/harbor-1366.jpg) · [휴대폰 연속 프레임](fx/harbor-390.jpg) · [24장](fx/long.jpg) · [동작 감소](fx/reduced.jpg)

Playwright 영상은 무음이며 같은 항구의 지정 상태에서 실제 공격 버튼을 누른 결과다. 장문과 동작 감소 정지 화면은 실제 제출을 모두 재생한 후 같은 영수증의 한 시점을 재생해 캡처했다. [화면별 시점과 음량](fx/screens.json)에 수치와 입자 잔여량을 남겼다.

- Chromium과 WebKit 각각 1366×768, 1920×1080, 1024×768, 768×1024, 360×740, 390×844, 844×390, 667×375의 공격 8건을 통과했다. WebKit에서 한 번 창이 종료되어 가로 2건은 새 창으로 다시 실행했다. Chromium은 공격 도중 390↔844 회전도 검증했다. 클릭과 터치는 자동화다.
- 프로필 전환, 잠금, 난이도 2와 고급 선택, 공용 순위 3개 전환을 모바일 크기에서 확인했다. 여기서는 설치 상태 플래그와 로컬 랭킹 대역을 사용했다. 배포용 빌드의 390×844 창에서는 두 엔진 모두 새 여행자로 실습을 시작해 교환·재배치·첫 공격 후 HP 21/77과 다음 안내를 확인했다.
- 15 → 30 → 45 → 55 → 65 → 95 → 209 → 355 → 639 → 798 순으로 표시했다. 토파즈 +146, 다이아몬드 +284, 지역 +159였다. 숫자 보간 시작점과 확정 정수를 구분하고 두 룬의 실제 숫자 텍스트가 355와 639까지 단조 증가하는지 추가로 확인했다.
- [신호 피크와 RMS](fx/signal.csv) 및 [전후 타이밍](fx/comparison.json)은 Chromium의 동일한 100% 효과음 슬라이더, BGM 0에서 측정했다. 샘플 1,024개 단위이며 contextMs는 각 창의 Web Audio 시계다. 시안 B, #83, 0.9.5의 피크는 0.102756, 0.075790, 0.111740이었다. 새 화면의 토파즈·다이아몬드·충돌은 3,101 / 3,421 / 5,901ms에 기록했다. 별도 BGM 동시 재생에서 룬 때 0.708배, 충돌 때 0.53배 수준으로 감소하고 설정한 0.64로 돌아왔다.
- 1366×768 항구에서 #83 → 0.9.5의 제출 처리 22.3 → 21.4ms, 프레임 간격 중앙값 37.8 → 35.1ms, p95 152.3 → 150.8ms, 관찰한 동시 FX 최대 42 → 35개였다. 재생 계획은 5,602 → 5,048ms다. **실제 재생은 6,162 → 6,053ms로 4.8~5.4초 목표를 초과**했다. 렌더링 지연을 감추기 위해 이벤트를 건너뛰지 않았다.
- 24장 스트레스 공격은 부하 중 2배속 계획 9.312초, 실측 22.53초였다. [전체 단위 검사 종료 후 재측정](fx/long-isolated.json)도 21.30초가 걸렸다. 지연 시 장식 입자를 줄이고 실제 표시를 마친 박자에만 제한적으로 시간 여유를 준다. 멈춘 대기나 튜토리얼 읽기는 별도로 처리한다.
- [24장 분석 비교](analysis.json)는 #83과 현재를 번갈아 각 100회 실행했다. 각 배열은 중앙값, p95, 최댓값 순이다. 정상 24장 분석 중앙값 8.7 → 9.4ms, 제출 43.3 → 44.2ms다. 극단적인 7중 내용절 반복 입력은 양 버전 모두 100/100에서 기존 분석 한도로 UNSUPPORTED였다. 임의 문법 성공으로 처리하지 않았다.

## 실행 방법과 결과

아래는 성공한 명령이다. 패키지 검사는 압축을 푼 위치에서 GAME, BASE, OUT을 각각 구현본, 기준판, 빈 출력 폴더의 절대 경로로 지정했다. 저장과 성능 검사의 과거 소스는 [0.9.4 준비 절차](../beta094/REPORT.md)에 #83을 추가했다. 브라우저 검사는 로컬 Vite 원점의 SB_BASE_URL을 사용했고 운영 Firebase에 접속하지 않았다.

```sh
node qa/check.mjs "$BASE" "$OUT/before" base
node qa/entry.mjs "$BASE" "$OUT/before" base
for d in 1 2; do
  node qa/check.mjs "$GAME" "$OUT/after" "$d"
  node qa/entry.mjs "$GAME" "$OUT/after" "$d"
done

# 저장소에서
npm run validate:data
node --test tests/beta094.test.js tests/credit091-boss.test.js tests/boss0241.test.js tests/v05-seal.test.js tests/v06-frost.test.js tests/v08-boss.test.js tests/finale-mechanics.test.js tests/finale-controller.test.js
node --test tests/combat-impact-audio.test.js tests/rune-identity-fx.test.js tests/score-crescendo-audio023.test.js tests/score-crescendo023.test.js tests/score-heat0181.test.js tests/score-rhythm0231.test.js tests/gamefeel-grammar.test.js tests/gamefeel-state.test.js
node tests/beta095-harbor.mjs
node tests/beta095-journey.mjs
node tests/beta094-targets.mjs
node tests/beta094-journey.mjs
node tests/beta094-decks.mjs
node tests/beta094-boundaries.mjs
node tests/beta094-versions.mjs
node tests/beta094-legacy.mjs
node tests/beta094-browser.mjs
node tests/beta094-restore.mjs
node tests/beta094-restore.mjs --webkit
node tests/beta095-seals-browser.mjs
node tests/beta095-profile-browser.mjs
node tests/beta095-browser.mjs --chromium
node tests/beta095-browser.mjs --webkit
BETA095_WIDTHS=844,667 node tests/beta095-browser.mjs --webkit
BETA095_WIDTHS=390,844 node tests/beta095-browser.mjs --chromium --rotate
node tests/beta095-browser.mjs --quick --video
node tests/beta095-compare.mjs "$PACKAGE/reference/SyntaxAtlas_Harbor_Feel_AB.html"
node tests/beta095-fx-browser.mjs
node tests/beta095-runes-browser.mjs
node tests/rune-identity-fx-browser.mjs
node tests/score-crescendo-fit023-browser.mjs
node tests/score-rhythm0231-browser.mjs
node tests/score-heat0181-browser.mjs
node tests/credit091-perf.mjs /.local-validation/beta092/base83
node tests/credit091-perf.mjs /.local-validation/beta092/base83 --boundaries
node tests/firestore-hall-rules.mjs
npm test
npm run build
npm run build -- --base /SyntaxAtlas/
git diff --check
```

- 전체 2,963/2,963, 실패 0, skip 0. 위 두 집중 묶음은 222/222, 65/65이고 전체와 중복된다. 데이터 4,705건 PASS, 두 빌드 성공. 큰 청크 경고는 남아 있다.
- 개발 중 노출된 최종전 과제의 쉼표, 구버전 상점·동결핵과 초기 설정, 룬 표시에 쓰인 과거 식별자 등은 해당 버전 고정 조건을 복원해 재검사했다. 과거 golden 자료는 유지했다. 신규 제출 버전, 난이도 1 회복 600, B 재생 시간과 펄스, 숫자 보간에 따라 달라진 기대값은 해당 정책에서만 갱신했다. 난이도 2 회복 1,000과 과거 공격 재생은 별도로 검사했다.
- 초기 부하 시험에서 시간 제한으로 긴 공격이 건너뛰어져 표시 예산 처리를 보완했다. WebKit 전체 단일 실행은 6건 뒤 창이 종료되었고 나머지 2건의 동일 검사를 별도 실행해 통과했다. 에뮬레이터는 JVM 언어 설정을 바꿔 로컬에서 재실행했다.

## 미검증 및 운영 주의

- **NOT RUN** Windows용 Playwright WebKit에서 AudioContext와 webkitAudioContext를 제공하지 않아 파형은 측정하지 못했다. 소리가 없어도 전투가 끝나고 중복 정산이 없는 것은 확인했다.
- **NOT RUN** 실기기 터치·노치, 설치형 PWA의 실제 실행, 휴대폰·이어폰·교실 스피커 청취, 학생 실사용 및 승률 측정. 화면 크기와 입력 모사를 실기기 검증으로 간주하지 않는다.
- **운영 미적용** 로컬 에뮬레이터에서만 검증했다. 기존 syntaxAtlasHall의 board와 cut은 보존한다. 운영자는 별도 승인 후 신규 syntaxAtlasHallD1, syntaxAtlasHallD2 각각의 board 및 cut에 대한 규칙을 검토·적용하고 익명 인증과 두 경로를 확인해야 한다. 규칙 미적용 시 동의한 기록만 기기에 대기한다. 다른 순위로 대신 올리지 않는다. 점수의 서버 재계산은 제공하지 않는다.
- main 병합, 자동 병합, Pages 배포와 운영 규칙 변경은 수행하지 않았다.
