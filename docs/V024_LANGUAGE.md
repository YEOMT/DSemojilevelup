# v0.24.0 문법 검사

기준은 `58cb4cee`, Node 24.19.0, Windows다. 본문 예문은 QA 입력이다. 게임은 기존 209종 어휘의 사전·형태·문형을 사용한다. 새 원정은 `vocabulary.0.19.0` 및 `causativeBarePolicy`에 `contentManifest.languagePolish024=true`를 더한다. 이전 원정에는 이 키를 채우지 않는다. 저장된 영수증의 재확인에도 해당 원정의 레지스트리를 쓴다.

## 전수 결과

|검사|정상|국소 오류로 감점|핵심 구조 실패|미지원|형태 없음 / 엔진 오류|
|---|---:|---:|---:|---:|---:|
|변경 전 정상 후보|1,881|10|522|1|0 / 0|
|변경 후 구정책 재실행|1,881|10|522|1|0 / 0|
|변경 후 새 원정|2,414|0|0|0|0 / 0|
|오류 대조 37건, 새 원정|0|20|17|0|0 / 0|

제공된 `audit/run.mjs`의 최선 등록 형태 기준이다. 변경 전 결과와 수정 후 구정책 결과 JSON은 전체 내용이 같다. 신규 정책에서 정상 후보 533건의 부당한 거절·경고를 해소했고 이전 정상 판정 1,881건에서 상태 회귀는 없었다. 이 표는 지정된 문장만 다룬다.

- P0345는 텍스트 변환이 good의 형용사 better를 먼저 선택하면 여전히 미지원이다. 실제 `card.well`의 `form.well.comparative`를 골라 제출하면 **I like this book better than that book**이 정상이다. 두 book은 별개 사본이다. 선택한 good을 몰래 변경하지 않으며, 미지원 시 카드와 턴은 그대로다.
- 정상 판정 중 17건은 주절 문형이 달라졌다. P0018·P0021·P2223~2224·P2237~2239·P2252~2254·P2266~2268·P2281~2283은 첫 동사의 자동사 해석보다 실제 공유 목적어가 있는 3형식 해석을 우선한다. P0318은 do + work가 강조와 본동사로 해석되어 기존 3형식에서 1형식으로 바뀐다. 해당 문장의 문형 배율과 룬은 새 근거를 따르며 수치 표는 그대로다.
- N0010 **I give him**은 단독 인칭대명사를 받는 사람으로 읽고 전달 대상 누락을 알린다. 제3자에게 그를 넘기는 의미로 목적지를 덧붙인 **I give him to you**는 인정한다. 문맥상 가능한 모든 생략을 추정하지 않는다.
- N0014·N0026에서 사역 make 뒤의 사람 + to + 동사를 명사 보어·목적 부정사·전치사구로 잘못 해석하던 경로를 막았다. **He made me work**, **I was made to work**, **He made me a gift**, **I made a gift to help him**은 정상이다.
- 20개 국소 오류는 수일치·보조동사 뒤 활용·관사·부정사 원형·비교 중복을 기존 감점 구조로 처리한다. 17개 구조 실패와 구분한다. `UNSUPPORTED`일 때 한도와 지원 범위 메시지를 구분해 돌려준다. 엔진 예외와 함께 모두 카드·턴을 보존한다.

## 근거와 동작

공통 목적어는 양쪽 동사가 타동사로 허용할 때만 연결하며 물리 카드 점수는 한 번만 합산한다. 의무 have to는 to 카드와 본동사를 포함하고 자체 완료 배율이 없다. 의문문은 도치와 실제 목적어·보어 빈자리를 확인한다. 간접의문문은 평서 어순을 지킨다. 감정 형용사의 that절과 주어절·보어절은 별도 역할로 연결한다. look at/for, look/feel like는 지배 동사가 있는 경우에 한정한다. 비교절의 대동사는 주격·일치를 확인하며 복원한 가상동사나 별도 시제 점수를 생성하지 않는다. 경험·강조, 병렬 to, 목적격보어, ready for school 및 명령문을 검사했다. What + a/an + 형용사 + 명사 감탄문에는 가상의 동사나 1~5형식 배율을 넣지 않는다.

`tests/grammar024.test.js`는 전달된 두 텍스트 목록과 독립적으로 작성한 기대값, 11개 구문군의 추가 정상 35건과 근접 오류 22건, 실제 등록 형태 선택과 카드별 점수 이벤트, 룬 발동, 턴·피해, 중복 명령 및 저장 후 공격 기록을 확인한다. 쉼표와 반복 사본이 있는 24단어 문장은 후보 5개, 작업량 6,284로 상한 128·90,000 안에 있었다. 같은 스냅샷의 로컬 재분석 15회 중앙값은 53.2ms, 범위는 26.7~121.8ms였다. 별도 25번째 단어는 길이 제한이 적용됐다.

지정 손패 17건을 실제 Controller에 제출했다. 일반 1-1, 연마 0, 해당 룬 Lv.1과 관련 문법 해금을 둔 검사 상태다. 자연 원정의 예상 점수로 해석하지 않는다. 아래 2건은 Chromium 1440×900에서도 같은 빌드의 구정책·신정책 손패를 각각 클릭해 조합하고 형태를 바꾼 후 공격과 최근 기록까지 확인했다.

|구분|선택한 실제 형태|구정책|신규 원정|최종 위력|실제 HP 감소|
|---|---|---|---|---:|---:|
|P0001 I think that you show and feel purposes|purpose → purposes|필수 성분 누락, 0|3형식, 룬 발동|795|77|
|P0008 I have to do my homework|두 번째 I → my|필수 성분 누락, 0|3형식, 룬 발동|413|77|

적의 남은 HP는 77이다. 초과 위력을 문법 감점으로 처리하지 않았다. 로컬 증거는 `.local-validation/v024/language/` 아래의 `reported.json` 및 문장별 `before`, `cards`, `after` PNG다.

## 재실행

저장소 루트에서 전달받은 audit 폴더를 사용한다. 도구는 기존 결과를 덮어쓰지 않으므로 출력 경로를 매번 새로 잡는다. 변경 전 원본은 기준 커밋에서, 구정책과 신규 원정 비교는 수정 후 코드에서 실행했다.

```powershell
$d = '.local-validation/v024'
node "$d/spec/audit/run.mjs" "$d/before-0240.json"
# 변경 후
node "$d/spec/audit/run.mjs" "$d/after-0240-legacy.json"
$r = Get-Content "$d/spec/audit/run.mjs" -Encoding utf8 -Raw
[IO.File]::WriteAllText((Join-Path (Resolve-Path "$d/spec/audit") "run024.mjs"), $r.Replace("causativeBarePolicy:true", "causativeBarePolicy:true,languagePolish024:true"))
node "$d/spec/audit/run024.mjs" "$d/after-0240.json"
node --test tests/grammar024.test.js tests/student-lessons022.test.js tests/grammar-learning.test.js
# 별도 Vite 로컬 서버 실행 중
node tests/grammar024-browser.mjs
```

집중 단위검사 99/99와 브라우저 스크립트 모두 종료 코드 0. 초기 검사에서 긴 문장을 한 손패에 전부 배정해 한도를 넘긴 것은 테스트 설정 오류였다. 이미 조합대에 있는 카드와 나머지 손패를 분리하고 실제 형태 선택을 거쳐 다시 검증했다.
