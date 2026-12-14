# 플레이어 QA · 문법·저장·랭킹

## 언어와 전투 근거

`tests/player-qa0231.test.js`에서 새 원정의 언어 레지스트리로 22개 문장 스냅샷을 검사했다. 단어마다 등록된 카드와 형태가 있고 반복 단어는 사본 ID가 다르다. 아래 표의 마지막 세 문장은 별도 지정 전투에서 기존 컨트롤러로 제출했다.

| 검사 | 확인한 결과 |
|---|---|
| 시제와 태 | I run. / I ran. / I am running. / I have run. / The book was written by her. 모두 VALID. 해당 문형과 과거·진행·완료·수동 근거를 확인했다. |
| 준동사·사역 | I want to read. / I like reading. / I make him work. 모두 VALID. 부정사·동명사·사역 근거를 구분한다. |
| 관계절 | The dog that runs is happy.는 주격, The book that I read is good.과 The book I read is good.은 목적격이다. |
| 명사절·간접의문문 | I know that you run.은 NOMINAL_THAT, I know where you work.는 NOMINAL_QUESTION이다. |
| 분사구문·가정법 | Seeing you, I smiled.와 Helped by you, I smiled.는 능동·수동, If I were you I would run.과 If I had seen you I would have smiled.는 가정법 과거·과거완료로 나뉜다. |
| 교정 가능한 오류 | He run. / I see an book. / I see a books. / Seeing you I smiled.는 VALID_WITH_ISSUES. 주어·동사 일치, 관사 형태, 한정사와 명사의 수 일치, 쉼표 누락이 각각 한 건이다. |
| 미지원 | ‘You run and ’ 7회 뒤 ‘I run.’을 붙인 23장 문장은 UNSUPPORTED이며 원인은 CLAUSE_LINK_CANDIDATES다. 실제 덱에서 해당 사본 수를 얻는 확률은 확인하지 않았다. |
| 7전 · I give you a book. | VALID. 4형식 209 → 토파즈 1레벨 355 → 지역 ×1.25로 443. 장막을 해제하고 443 피해를 줬다. |
| 7전 · I give a book to you. | VALID. 3형식 198 → 전치사구 208. 토파즈와 지역 배율은 발동하지 않았다. 장막이 유지돼 ×0.25로 52 피해를 줬다. |
| 7전 · I give. | INVALID_CORE. 점수 사건과 피해가 모두 0이다. |

7전은 지정한 항구 수문장과 같은 룬을 사용했다. 두 정상 공격에서 장막 결과의 ID와 한국어 설명이 실제 BOSS 점수 사건과 일치했다. `student-lessons022`는 별도로 1~47전의 표시 모델에서 예문을 읽어 각 사본을 지정하고 제출한다. 실제 지역 배율이 한 번만 등장하고 표시값과 같았다. 네 어휘 모드에서 예문을 해석했고 48~50전 준비 화면에는 고정 배율을 제시하지 않았다. 과거 영수증의 사역동사 해석도 그대로 유지됐다.

## 저장과 랭킹 경계

| 검사 | 확인한 결과 |
|---|---|
| `text-shop-flow` | 지정한 보스 승리 경계에서 6개 상점과 4·8지역 선택을 거쳐 4·13·23·33·43·48전에 진입했다. 복원 전후 공개 상품·카드·골드·지급 기록과 난수 상태를 비교하고 중복 명령을 거부했다. |
| `vocabulary019-policy`, `v061-save-integrity`, `finale-compatibility` | 구버전 저장의 제외 어휘·형태·희귀도, 보상·상점·구매·연마, 해금·임시 카드와 RNG 회귀를 확인했다. |
| `profile` | 동명 프로필의 ID 격리, 반복 완료 이벤트의 한 번 반영, 저장 안전 지점, IndexedDB를 사용할 수 없는 상황에서의 실패 처리를 확인했다. |
| `firestore-hall-lifecycle` | 대역을 사용해 개인 기록 우선, 전투 중 요청 차단, 취소·공용 기기·동점·오프라인 대기열을 확인했다. 운영 Firebase는 NOT RUN이다. |

브라우저의 실제 IndexedDB와 화면 조작 결과는 [종합 보고서](../../PLAYER_QA_SCORE_RHYTHM_0.23.1_REPORT.md)에 따로 기록한다. `player-save0231-browser.mjs`의 비교 대상은 시드 `crescendo.1`의 실제 첫 손패에서 run 형태를 선택한 EDIT, 88점 공격의 REWARD, 보상을 건너뛴 BETWEEN_BATTLES다. 다른 프로필의 빈 슬롯과 새로고침·탭 재접속 뒤 3개 슬롯의 RunState 전체를 대조한다. 브라우저 검사는 학생 체험이나 실기기 사용성을 증명하지 않는다.

## 별도 실행한 Node 검사

| 명령 | 결과 |
|---|---|
| `node --test tests/player-qa0231.test.js` | CONFIRMED · 2/2 |
| `node --test --test-concurrency=1 --test-reporter=tap tests/student-lessons022.test.js tests/v061-save-integrity.test.js tests/finale-compatibility.test.js tests/firestore-hall-lifecycle.test.js tests/profile.test.js` | CONFIRMED · 30/30 |
| `node --test --test-concurrency=1 --test-reporter=tap tests/text-shop-flow.test.js tests/vocabulary019-policy.test.js` | CONFIRMED · 19/19 |

집중 검사 수는 전체 단위 테스트 수와 중복된다. 별도 실제 오류는 재현되지 않았다.
