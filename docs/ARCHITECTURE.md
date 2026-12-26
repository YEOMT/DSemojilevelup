## 0.9.9 베타의 새 원정과 전투 정산

- `NEW_RUN`이 원정과 콘텐츠 명세에 `balance.099.v1`을 함께 남긴다. 둘 다 없으면 기존 규칙을 따른다. 원정·채점·밸런스 버전은 독립적이다. 저장 검증에서는 룬 목록과 공격의 당시 조건을 대조한다.
- `progressionEligibility`는 실제 해금, `comboEligibility`는 해당 공격에 허용되는 채점 범위를 반환한다. 안내와 공급은 전자를, 공격·재생 검증은 후자를 참조한다.
- `runeStructures099`는 확정한 분석 하나에서 기여한 실물 ID, 연결된 절, 서로 다른 문법군을 구한다. 슬롯 순서대로 적용한 뒤 구두점, 지역 보너스, 저항 또는 보스 처리 순으로 확정한다. 저항 돌파의 근거는 같은 공격에서 발생한 지역 이벤트다. 다음 공격의 적 상태를 변경하지 않는다.
- `shopRuneQuote`가 매물과 직접 강화의 공통 견적을 계산한다. `upgradeShopRune`은 컨트롤러의 제안 상태에서 거래 하나를 정산한다. 복원 시 상점 입장 시점 장비와 거래 순서를 따라가므로 퇴장 후 룬을 교체해도 이전 거래를 검증할 수 있다.

## 0.9.8 베타의 분석과 부분 점수

- 원정용 레지스트리와 제출용 레지스트리를 구분한다. 제출한 공격을 다시 검증할 때는 당시 스냅샷의 정책을 따른다. 이중 인장과 최근 공격은 오래된 순서부터 버전을 대조한다.
- 의문 보충어와 당위 that절은 지배어와 문형이 허용하는 완전한 항을 이어 붙인다. 각 항이 자기 범위와 오류를 소유한다. 명사절 근거가 여러 개여도 지역 보너스는 한 번 적용한다.
- 명령형 교정은 if·when절과 결합한 실제 입력에서 한 동사의 원형만 바꿔 검증한다. 원문은 그대로 두고, 가상으로 고친 동사에 의존하는 보너스는 제외한다. 명시적 her 선택만 fixedCase로 구분하며 이전 자동 선택은 그대로 해석한다.

## 0.9.7 베타의 제출과 재생

- 원정의 `gradingPolicy`와 공격의 `sentenceSnapshot.gradingPolicy`는 서로 다를 수 있다. `registryForVersion`은 원정 생성 당시의 계약, `submissionRegistry`는 미제출 편집 및 분석, `registryForReceipt`는 확정 기록 검증을 담당한다. 기존 저장을 새 원정으로 다시 만들지 않는다.
- 목표 문법과 보스는 유효한 절의 분석 근거를 사용한다. 명령문의 암시 주어에는 실제 카드 ID가 없다. 상관 비교급의 두 부분은 명사절이 아니다.
- 입력은 접촉별로 완료와 취소를 구분한다. 룬과 충돌은 이미 확정한 사건을 표시한다. 후속 파동과 진동은 피해를 다시 적용하거나 다음 명령을 기다리게 하지 않는다.

## 0.9.6 베타의 전투와 해금 경계

- 새 원정은 `character`를 바꾸지 않고 `starterDeckId`와 정책을 설정·콘텐츠 선언·생성 이력에 고정한다. 별도 난수 스트림은 새 시작 덱의 추가 추첨에만 쓰인다. 전투 자원은 덱 기본값에 장착 룬을 한 번 적용해 확정한다. 전투별 HP, 미리보기, 저장 검증은 해당 원정의 보스 정책을 따른다.
- `stage.js`가 기여 단어를 공격에 남긴다. `wordEvidence.js`가 당시 정책의 실물 사본과 유효 성분을 대조한다. 확정 공격과 영구 사본 변화에 대한 해금은 `RunController`가 프로필 이벤트에 넣는다. 영구 권한과 공개 확인 여부는 IndexedDB 트랜잭션 안에서 기존 값과 합친다. 이전 세이브의 증거 확인은 전투 상태를 수정하지 않는다.
- 재생기는 단조 시계로 한 공격의 박자를 누적하고 숫자의 표시 프레임을 확인한다. 룬 이동과 도착은 연속하되 실제 점수 사건의 순서를 유지한다. 렌더링과 사운드는 공격을 재정산하지 않는다.
- 공용 순위는 기존 `board`와 `cut`을 유지한다. 새 기록에 한해 같은 트랜잭션에서 덱 부가 문서를 갱신한다. 표시는 동일 난이도와 등록 순서, UID가 일치할 때만 연결한다.

## 0.9.5 베타의 규칙 선택

- 원정은 `boss.095.v1`과 난이도를 설정 및 콘텐츠 선언에 고정한다. 적 생성과 전투별 스냅샷은 `bossRulesFor`에서 가져온다. 없는 과거 정책은 보충하지 않는다. `validateBossPolicy`가 실제 상태와 이력을 대조한다.
- 유효한 신규 제출은 `submissionRegistry`가 담당한다. 저장된 공격은 제출 시점 정책으로 검증한다. 원정의 보상 정책과 현재 문법 버전은 독립적이다.
- 전투 연출은 확정된 정수와 사본 ID를 읽는다. 점수 룬의 이동은 앞 박자에 시작하고 도착 시 수치와 소리를 갱신한다. 턴·자원 룬은 실제 이동 대상에서 반응한다. 연출 재생은 원정 명령을 정산하지 않는다.
- 공개 후보는 기존 필드를 유지하고 `rulesetForRun`으로 게시판을 결정한다. 개인 최고와 대기열은 동일 UID에서도 규칙별로 분리한다. 학습 통계는 기존 집계를 유지한다.

## 0.23.2 점수와 공격 연출, 보상 복귀

- `buildScoreCrescendoPlan`은 기존 사건마다 260ms를 제안한다. `buildPresentationTimeline`에서 중복 키의 표시를 제외하고 정상 반복은 보존한다. 룬 이동 정보는 직전 SCORE의 `flight`에 붙는다. 직전 박자가 없거나 실습 확인으로 분리되는 경우에만 단독 RUNE_FLIGHT를 사용한다.
- `playAttack`은 일반 재생의 동기 처리 시간을 그 박자의 대기에서 차감한다. 늦어져도 다음 박자에서 시간을 빼지 않는다. 안내는 기존 가이드 시계로 처리한다. UI 효과와 음향은 이미 배속을 적용한 표시 시간을 받아 사용한다.
- `runeFX`가 비행 경로와 움직이는 빛을 관리하고 도착 때 회수한다. 장식 입자가 세 자리를 비워 두므로 앞 파동과 다음 비행이 동시에 보인다. 공격이 취소되면 같은 세션이 만든 효과를 정리한다. 재생용 정보는 영수증이나 세이브에 기록하지 않는다.

- `createDOMPresentation`은 복제본이 준비된 시점에만 조합대 카드의 불투명도를 바꾼다. 원래 노드와 속성 우선순위를 연출 단위로 보관하고, 중단이나 종료 시 해당 노드만 복구한다. 튜토리얼 건너뛰기는 그 재생이 소유한 헤더 버튼만 정리한다.
- 보상 복귀는 `modal().wasDismissed()`에서 직접 닫기와 모달 교체를 구분한다. `main.js`가 원정·프로필·제안 ID·리비전을 대조하고 `renderReward`가 현재 선택 가능 여부를 확인한 뒤 기존 후보를 다시 그린다.

## 0.23.0 점수와 소리의 재생 경계

- `scoreCrescendo`는 확정된 `scoreTimeline`에서 `meaningfulComboEvent`에 해당하는 증가만 센다. 원본에 없는 ID는 재생 중에만 원본 인덱스로 식별한다. `presentation`이 각 단계의 실제 시간을 정하고, 재생할 때마다 새 세션을 부여한다.
- `RUNE_FLIGHT`에서는 룬이 깨어나 빛을 보낸다. `SCORE`에서 확정된 수치와 라벨, 빛의 도착, 점수음을 같은 호출 안에서 처리한다. 숫자 변형은 `scoreOverlay`가 맡고 `scoreEffects`는 근거 카드와 라벨, 입자만 담당한다.
- `POWER`의 확정 반응은 정상 재생에서 한 번만 실행한다. 결과 복구 시 값 동기화는 무음이다. `AudioManager`는 같은 SFX 버스에서 현재 세션의 음성과 타격 시 BGM 감쇠만 정리한다. 화면 회전은 점수 순번을 초기화하지 않는다.
- 출력 수명과 표시용 키는 저장하지 않는다. 피해·기믹·카드·턴·완료의 정산 주체는 계속 `RunController`다.

## 0.20.1 화면 수명과 읽기 범위

- `recordTabs`는 같은 창 안에서 패널과 스크롤을 보존한다. `openHallOfFame`은 기기 기록 본문을 재사용하고 공개 조회를 창 수명에 묶는다. `main.js`의 소유자·경로·프로필 검사가 늦게 도착한 응답을 막는다.
- `openRecords`는 선택 프로필과 원정 정책에 맞는 집계를 조회한다. 이전 규칙은 별도로 열고, 원문 근거 없는 최고점에는 임의의 문장을 붙이지 않는다.
- 엔딩 이동과 그림은 한 몸체 치수를 공유한다. 결과의 최고 문장은 표시 너비에 맞추고 하한보다 길면 그 줄에만 가로 스크롤을 둔다. 화면 변경은 정산·기록·음악 명령을 추가하지 않는다.
- 상점 상품 설명은 `shop.stageId`, 장소와 음악은 기존 표시 지역을 따른다. 버리기는 손패 선택 UI를 거쳐 기존 교환 명령으로 이어진다.

## 0.20.0 엔딩 표시와 정산 경계

- `endingEligibility`는 실제 FINAL50_CLEAR/48~50 영수증/50승 settlement/기기 archive 완료 및 비QA 여부를 검사한다. main의 controller owner/presentation epoch와 세션 내 자동 재생 집합이 중복 진입을 막는다. 새 저장 필드는 없다.
- `endingModel`은 완료 원정을 읽어 최종 영구 WORD/OPERATION 사본과 실제 registry/sceneAssets를 연결한다. 삭제·임시·장애물 제외, 동일 단어의 별개 사본은 보존한다. `endingSequence`의 단일 시계는 수동/가시성 정지와 행진만 배속을 분리한다.
- `ending`은 수평 이동/부유/좌우반전 레이어를 분리하고 현재/곧 나올 이미지만 준비한다. 완료·취소·실패 시 observer/timer/image callback을 정리한다. 표시 오류는 저장된 결과로 복귀한다.
- `musicContext`는 실제 최종전 적 ID로48/49/50을 선택하고 `beginEnding/endingTitle/endingResult`로 암전·음악 시작·결과의 수명을 분리한다. 같은 곡/owner에는 기존 source를 유지한다. 종료된 원정의 hall 하위창은 로비 routing 없이 캐시된 목록으로 돌아온다.
- `discard020.css`는 기존 손패 위 예약행만 정돈한다. 선택모드의 본문/키보드는 선택만, 확정은 기존 EXCHANGE. 원본 카드/판정/거래/RNG 코드는 변경하지 않는다.

## 0.19.0 어휘·원정 정책 경계

- `language/vocabulary019.js`는 동결된 `clause014Registry`를 복제해 어휘·어의·형태·희귀도·공급 목록을 파생합니다. 47개 물리 카드와 3개 보조 동사 어의를 추가하며 문장 정답표를 production에 넣지 않습니다. 기존 parser의 기능 버전과 문형을 계승합니다.
- NEW_RUN만 `vocabularyPolicy: vocabulary.0.19.0`과 language/generator 0.19.0을 고정합니다. game/save/campaign은 0.14.0입니다. `registryForVersion(run)`은 해당 원정의 어휘 정책을 선택하고 제출 snapshot/영수증은 languageVersion을 보존합니다. 정책 없는 구원정은 원래 레지스트리·공급·희귀도를 사용합니다.
- 시작 덱 생성·보정·대체·검증은 같은 생성기 정책을 사용합니다. 보상·상점·입장 지급·임시 카드·사전·형태 선택·공격 및 저장 검증에도 원정의 어휘 문맥을 전달합니다. 기존 manifest 전체 ID 검증과 정책 불일치 거부는 유지합니다.
- 공급 제외는 획득 경로에 적용하고 구저장 복구에는 적용하지 않습니다. 다품사도 하나의 cardInstanceId와 단일 기본 점수·연마·소모를 유지하며, 최종 문법 역할만 기존 문형·룬 근거에 사용합니다. `word-polish.0.18.5`의 계수와 경제 가격표는 변경하지 않습니다.

[어휘 목록·실제 검사·제한](VOCABULARY_0.19.0_REPORT.md). 아래 이전 정책의 구조와 실행 이력은 보존합니다.

## 0.18.6 표시 계층

`AttackResolution → impactProfile → presentation(IMPACT hold / RECOIL release)`는 상태를 쓰지 않는다. `combatImpact`의 임시 SVG clip은 실제 무대에서 HP·이름·지역 안내·점수의 사각형을 차감한다. 배경 진동은 원본 DOM을 유지한 전투 영역의 일시적 복사본이며 기존 overscan 안에서만 움직인다. `monsterArt`는 공통 캔버스/발 fitting과 반동 transform을 분리한다. 완료·취소·가시 영역 변경 시 반동·FX·공격 음향을 정리한다.

# 0.18.5 카드 표시와 희귀도 점수 경계

- `wordBaseScore(definition/model/snapshot, policy)`와 `wordCardScore`가 UI·CARD_BASE·기여 제외·연마 거래의 동일 점수를 계산한다. 신규 정책은 명시적 rarity가 필요하고 운영/장애물은 WORD 점수로 취급하지 않는다.
- NEW_RUN만 `word-polish.0.18.5`를 선택한다. 기존 0.18.1 상수와 정책 없는 분기를 유지한다. 제출 snapshot의 원래 baseScore를 보존하고 신규 정책에만 정의의 rarity를 추가한다. Fate 영수증은 실제 정의의 rarity도 대조한다.
- `card-rarity-finish`/`card-engraving`은 입력·상태 없는 정적 레이어다. 폰트/카드 box/선택·형태 hit box는 기존 값이며 DROP/FX용 pseudo-element는 유지한다. `displayMode`로 희귀도 표시 여부를 정하고 읽기 전용 여부로 추정하지 않는다.
- 공용 랭킹 ruleset은 여전히 이 점수 정책을 분리하지 않는다. 기존 기록/대기열/Rules를 수정하거나 연결하지 않았으며 활성화 전 승인된 점수 정책만 제출하는 별도 방침이 필요하다.

## v0.18.4 표시 계층

`combat.js`는 PC/세로/가로에서 동일 행동 버튼·룬·안내 노드를 옮기며 Controller 명령을 추가하지 않는다. `viewport.js`의 손패 페이지는 유한한 실제 폭과 cardInstanceId anchor로 계산하며 게임 handLimit은 변경하지 않는다. `targetGrammarModel`은 기존 지역 문법/bonusHelp와 확정된 현재 보스 과제만 읽는다. 카드 renderer의 `data-rarity`/`data-polish`는 같은 cardModel의 표시 속성이다. Score Heat의 가로 표시 위치는 실제 HUD 사이 및 보드 위 공간에서 측정하며 엔진 이벤트 after는 그대로 사용한다.

# 0.18.3 모바일 UI와 공개 주소 경계

- `viewport`의 손패 페이지 계산은 유한한 컨테이너·카드 실측을 사용하고, 카드 열 수/물리 ID/원정 상태와 분리한다. 회전 시 첫 가시 사본을 가능한 한 보존한다.
- 카드 본문·형태·세부 편집은 별도 입력 대상이며 같은 Controller 명령을 재사용한다. 세로 통합 보너스/룬 행과 retained 몬스터 view를 유지하고, Score Heat는 실제 guide 기하 안에 라벨 높이까지 측정한다.
- `bossGuideModel`은 실제 기믹이 있는 보스만 반환한다. 상태·과제는 committed snapshot이고 준비 조회가 과제/RNG를 생성하지 않는다. 명시적 modal actions만 본문과 분리해 확인/취소 접근을 보존한다.
- `config/publicIdentity`는 공개 URL만 제공한다. 패키지·manifest 경로가 바뀌어도 IndexedDB/localStorage/익명 인증/Firebase/원정 정책 식별자는 바뀌지 않는다. 설치 안내는 실제 설치 이벤트의 1회 소비와 수동 안내를 분리한다.

# 0.18.1 연마 정책과 표시 경계

- `wordPolishPolicy`는 새 원정 시에만 선택한다. top-level/contentManifest/공격의 balance/최고 공격 정책 간 일치를 검증하고 정책 없는 구저장을 기존 값으로 읽는다. 새 WORD 기여는 단일 `wordCardScore`/`wordPolishBonus`가 계산한다. 문법·룬·보스 수식은 그대로다.
- `RunController`가 정산하고 `transactionFeedback`는 성공 전후 카드와 영수증을 검증해 표시만 한다. 구 공격의 연마 표시도 확정된 snapshot에서만 읽고 기록에 쓰지 않는다. 게임 RNG나 상태를 다시 변경하지 않는다.
- scoreOverlay는 실제 조합대 첫 줄/가시 영역에 독립 배치하고 after값을 heat tier에 적용한다. 기존 runeFX 예산·cleanup/SFX 버스를 공유하며 BGM과 분리한다. 새 모바일 공격 rail은 동일 버튼 노드를 이동한다.
- Firestore 정책/스키마는 그대로이며 구/신 점수의 경쟁 조건 차이는 [보고서](SCORE_HEAT_COMBAT_POLISH_0.18.1_REPORT.md)에 남긴다.

# 0.16.1 Firestore Top50 경계

- `hallOfFame`는 실제 DEFEAT/CONTENT_COMPLETE에서 로컬 최고 기록과 종료 근거를 먼저 저장한다. 네트워크는 결과/엔딩 표시를 기다리게 하지 않는다. 기존 전투·보상 상태 커밋은 계속 RunController만 수행한다.
- 현재 정책의 엄격한 개인 최고 개선만 영속 후보가 된다. 이전 정책 후보/개인 기록은 보존하고 종료 근거 없는 옛 pending은 전송하지 않는다. UID·requestKey가 늦은 응답의 신규 후보 삭제를 막는다.
- `firebaseAnonymousAuth`는 기존 `syntax-atlas-hall` 앱/익명 UID와 브라우저 영속 인증을 유지한다. `firestoreHallTransport`는 일회성 서버 읽기와 최대3회 트랜잭션 시도만 사용하며 realtime listener는 설치하지 않는다.
- 로비에서 명예의 전당을 열 때 board 한 문서(최대50행)를 읽는다. 제출 후보는 작은 cut 문서를 먼저 확인하고, 가능할 때만 트랜잭션에서 최신 board/cut을 다시 읽어 비교한다. 전투/새 원정으로 장면이 바뀌면 대기 중 후속 요청을 취소한다. 이미 서버에 전달된 요청의 수신 완료가 게임 정산을 재실행하지 않는다.
- `shared/firestoreHallContract`는 공개 최소3필드 후보와 UID/acceptedOrder가 추가된 행을 정의한다. 진행도 우선, 최종 클리어 동률에서만 데미지 우선, 완전 동점은 기존 유지다. 개인 문장·runId·공격 원문은 upload 경로에 없다.
- Firestore `syntaxAtlasHall/board`에 `rows` map과 정렬 `order`를 함께 저장하며 최대50명만 존재한다. `syntaxAtlasHall/cut`은 마지막 순위의 작은 메타데이터다. 탈락자 문서/전체 이력은 만들지 않는다.
- Rules는 자기 행 신규/엄격 개선과 full50의 기존 마지막 UID 탈락만 허용한다. 나머지 행과 상대 순서가 불변이고 새 자기 행의 양옆 정렬을 확인하므로 기존 정렬에서 한 행의 삽입만 허용된다. 두 문서는 `getAfter`와 동일 revision으로 원자적 갱신을 요구한다. 전체 문서 삭제/다른 경로/목록 조회는 금지한다.
- 앱 버전만 변경하고 local contract/기존 IDB stores는 유지한다. 과거 Functions 파일은 역사적 단위 검사용이며 활성 Firebase 배포 설정과 production import에서 제외했다.

[실제 검증](FIRESTORE_HALL_0.16.1_REPORT.md), [연결과 한계](HALL_FIRESTORE_SETUP.md). 아래 Firebase Functions 설명은 이전 설계다.

# 0.16.0 표시 자산과 기록 경계

- `sceneAssets`/`monsterAssetsLater`는 원본 경로·공통 기하·확정 골렘 상태만 매핑한다. `monsterArt`는 IMPACT에 피격하고 기존 view의 취소/늦은 로딩을 정리한다. 게임 계산과 원정 상태에 에셋 필드를 추가하지 않는다.
- `main`은 기존 `FINISH_PRESENTATION` 뒤 `hallOfFame.capture`를 저장 큐에 넣는다. 완료 시 기존 IDB stores 한 트랜잭션이 후보/outbox/완료 원정/프로필/복귀 포인터를 보존한다. 이후에만 자동 엔딩을 시작하고 네트워크 `flush`는 기다리지 않는다.
- `endingSequence`와 `ending`는 중단 가능한 표시 타이머/다이얼로그다. 게임 명령·보상·원정 정산을 호출하지 않는다. reload는 결과 화면, 재생은 표시만 반복한다.
- `hallOfFame`는 같은 원정의 진행도·최고 공격을 통째로 선택하고 인증 전에도 영속 대기한다. UID를 고정한 후보와 requestKey가 늦은 응답의 새 후보 삭제를 막는다. `firebaseHallTransport`는 연결된 경우에만 Firebase 모듈/익명 인증을 사용한다.
- `firebase/functions/hallContract`는 클라이언트/함수의 공유 검증·정렬 계약이다. Callable은 인증 컨텍스트 UID와 서버 시각으로 RTDB Top50 자체를 트랜잭션 갱신한다. 직접 클라이언트 쓰기는 금지한다. 전체 점수 엔진 재실행/완전한 부정행위 검증은 제공하지 않는다.
- `ui/hallOfFame`는 열기/새로고침 시에만 공용 순위를 조회한다. 기존 `clearLeaderboard`의 엄격한 FINAL50 완료 검증은 그대로다. 공개 연결이 없는 빌드는 미연결을 명확히 표시한다.

[실행 결과](MONSTER_ENDING_HALL_0.16_REPORT.md), [Firebase 운영 경계](HALL_FIREBASE_SETUP.md).

# 0.15.1 R2 표시와 준비 경계

- `services/presentationRegion.js`: 현행 보스 뒤 상점/4·8지역 선택의 장소를 도출한다. `theme`, `shop`, `progression`, `musicContext`가 공유한다. legacy 지역 시작 상점은 대상 지역 그대로다. 오디오 엔진·fade-out → BGM 1초 무음 → fade-in은 변경하지 않는다.
- `ui/firstPreparation.js`: Controller owner와 run/stage/encounter/revision을 묶은 일회성 UI 게이트. 현행 일반 첫 전투에만 적용한다. 미리보기는 `roundsForRun`/정적 안내를 읽으며 dispatch·셔플·지급·상점 생성 없이 표시한다. 확인 시 기존 명령을 소비한다.
- `ui/dom.js`의 선택적 size와 `interfaceCohesion.css`: 사전 1080 / 문법 720 / 설정 560px 상한. 가시 영역·safe area와 기존 top-layer 배치를 재사용하며 다른 팝업 폭은 변경하지 않는다. 짧은 가로 설정은 두 그룹을 병렬 배치하고 본문 한 곳이 스크롤한다.
- `ui/overlays.js`의 사전은 원정에서 만난 lexeme만 읽는다. `formView.dictionaryForms`는 표시 중복만 묶고 원본 형태 ID/언어 데이터를 수정하지 않는다. 하단 카드 묶음은 실제 해당 영역만 읽고 뽑기 순서는 공개하지 않는다.

[검사·대표 화면](INTERFACE_COHESION_0.15.1_REPORT.md). 아래 기존 엔진/저장 경계는 유지한다.

# 0.15.0 정책과 일회성 표시

- `data/playFeedbackPolicy.js`의 선택적 정책은 NEW_RUN에서만 생성한다. 원정과 contentManifest의 일치 여부를 로드 시 검사한다. 기존 language/deck/HP/economy 계약은 상속하고 구저장을 자동 승격하지 않는다.
- `engine/fateThreads.js`는 기존 실제 주절/분사구문/가정법 근거를 받아 예견, 두 실, HP 하한, 피해를 순서대로 한 번 계산한다. `clauseThreadsState`는 정책별 resolver로 전용 영수증을 재검증한다. 상태 커밋은 계속 RunController 단독이다.
- `guidedTutorial`의 명시적 새 순서는 숨은 메뉴/점수 gate를 포함하지 않는다. 구세션은 옛 순서다. `guidedCoach`는 현재 보이는 대상과 손패 페이지를 사용하며 카드/RNG를 변경하지 않는다.
- `deck`의 선택적 collector는 실제 DISCARD/RESHUFFLE/DRAW 순서만 기록한다. Controller가 성공한 명령 결과에 actionKey와 revision을 붙이고 `cardMovement`가 복사본만 재생한다. 원정 저장에 모션 로그를 누적하지 않는다. 취소/이탈/viewport 변화는 표시만 정리한다.
- `transactionFeedback`은 성공한 명령의 실제 전후 상태를 사용한다. 강제 완료 모달 없이 해당 상품/사본과 골드 변화를 표시한다. `models.polishPreview`가 상점/보상/상세의 전후 표시를 공유하며 사전 모드는 관리 수치를 숨긴다.

[실제 검사와 범위](PLAY_FEEDBACK_0.15.0_REPORT.md). 아래 구조는 이전 정책과 함께 보존한다.

# 0.14.1 표시 경계

- `ui/targetGrammar.js`는 버전별 기존 안내를 읽는 모달이다. 해석·보상·RNG를 호출하지 않는다. 모바일 자원은 header가 아닌 retained `enemy-tactics`에 표시한다.
- 쉼표는 여전히 WORD 외부 anchor다. `boardLayout`은 쉼표가 있는 행의 경계 공간만 예약한다. 기존 8/12 단어 묶음·스크롤·24단어 한도를 바꾸지 않는다.
- 기존 pointer hit-test/guard가 INSERT와 SWAP을 정한다. CSS 경계 바는 layout에 참여하지 않고 ghost를 바꾸지 않는다. 상태상 불가능한 대상에는 안내하지 않는다.
- `cardFeedback`은 성공한 SET_FORM 뒤 새 DOM의 ID를 찾는다. `scoreFeedbackLabel`/presentation은 확정 감소량을 한 번 표시하고 오류 근거만 강조한다. 계산기는 변경하지 않는다.
- `services/imagePreparation.js`는 현재/인접 최대 두 장면의 진행 중 URL을 공유한다. decode 실패 시 유효 intrinsic 크기를 확인한다. 배경+idle 표시 묶음은 최대 600ms이며 명령·입력은 기다리지 않는다. monster/panorama는 원래 bounds/fit 후 표시하고 view cleanup/생존 상태를 유지한다. hit의 늦은 도착이 피격을 재실행하지 않는다.

[실제 검사](UI_FEEDBACK_0.14.1_REPORT.md). 아래 기존 구조는 유지한다.

# 0.14.0 문장부호와 새 정책

- `punctuation.js`는 WORD 외부의 쉼표 위치/문자열 표현만 소유한다. `game/commaTool.js`는 해금·앵커 정리·저장 불변조건을 담당한다. 위치 변경도 RunController 명령으로만 커밋한다.
- `language/clause014.js`는 0.12.1 registry를 복제해 새 정책을 분리한다. 파서는 등록된 동사의 문형·태와 실제 주절 주어를 연결해 `participialAdjuncts`를 만든다. 형태 철자만으로 시제/보스 근거를 만들지 않는다.
- 점수는 기존 단어/문법 → 룬 → 별도 쉼표 오류 감점 → 지역/저항/보스 순서다. 보너스 해금과 구조 성립은 분리한다. `clausePolicy.js`의 ×1.60/×0.90은 구현 초기값이다.
- `engine/clauseThreads.js`는 정상 근거/보스 직전 위력으로 실 해제 후 동일 공격의 HP 하한을 정한다. `game/clauseThreadsState.js`는 짧은 별도 영수증을 재구성하며 최근 도감 기록이 잘려도 유지한다. 48은 실제 소유 사본 witness에 새 후보만 추가하고 49의 주절 시제 검사는 유지한다.
- `ui/commaTool.js`는 기존 hand dock의 독립 보조칸과 좁은 앵커 표식만 추가한다. 표식은 grid item/WORD가 아니며 PC12·휴대폰8열을 유지한다. 기록/로컬 랭킹은 기존 규칙과 `syntax-atlas.0.14.0`을 구분한다.

[검사와 한계](CLAUSE_COMMA_0.14.0_REPORT.md). 아래는 이전 구조 기록이다.

# 0.13.1 가시 영역과 전체화면

`visualViewport.js`가 뷰포트와 호스트 변화 통지를 소유한다. 루트 레이아웃 치수·입력 특성으로 휴대폰 배치를 정하고, 실제 보이는 사각형은 별도로 측정한다. 휴대기기 앱 스크롤 영역과 네이티브 모달이 같은 가시 좌표를 사용한다. 낮은 태블릿 무대에서는 골렘의 기존 부위 노드를 HP 패널에 둔다. `immersive.js`는 제스처 요청/거절/복사와 앱 표시 모드만 관리한다. RunController와 오디오는 기존 소유권을 유지한다. [검증과 구현 위치](IMMERSIVE_LINK_0.13.1_REPORT.md)

# 0.13.0 표시 전용 레이아웃

- `deviceLayout`이 터치 가능 여부·coarse/mobile·root client viewport로 handheld 표시를 정한다. PC 콘텐츠가 `innerWidth`를1160px로 확장하더라도 실제667px 화면으로 복귀한다. 기존 `atlas:cancel-drag`/`atlas:viewport` 수명을 재사용한다.
- 휴대폰에서 `boardLayout.mobileBoardLayout`은 한 줄에 최대 8장의 폭을 계산한다. CSS가 기존 12장 단위 DOM 묶음을 가로질러 같은 카드 노드를 이어 배치하며, 넘치는 줄은 내부 스크롤과 ↑↓ 버튼으로 접근한다. 글자는 손패와 같은 높이를 쓰고 칸을 넘는 단어만 실측해 가로폭을 맞춘다. PC는 12장 단위 행을 사용한다. `cardPager.memory`는 뷰의 페이지 번호만 보존하며 저장/RNG에 참여하지 않는다.
- 동일 전투의 상단 DOM·몬스터 수명은 유지한다. 휴대폰 HUD는 실제 자원에서 갱신한다. 골렘의 실제 부위 노드만 휴대폰 HP 내부 스크롤에 놓고, PC에서는 기존 둘째 행으로 복귀시킨다. 정산/기믹 판정은 바꾸지 않는다.
- `panoramaPreview`는 기존 asset manifest와 alpha bounds로 준비 화면의 비율·몸체·접지를 계산한다. 기존 전투 스케일/피격점과 분리하며 cleanup에서 ResizeObserver와 이미지 callback을 해제한다. `renderBetween`은 읽기 전용 preview와 기존 명령을 유지한다.

[실제 검사와 한계](PANORAMA_MOBILE_0.13.0_REPORT.md). 아래는 이전 구조 기록이다.

# 0.12.2 입력 수명과 앱 버전

`appVersion.js`는 배포/표시만 소유한다. 원정·언어·저장 계약은0.12.1이다. `input.css`는 게임 제스처와 내부 scroller/input의 native 동작을 구분하며 시각 배치는 바꾸지 않는다. 앱당 한 `inputGuard`가 포인터 묶음과 취소된 compatibility click을 관리한다. 카드/룬 drag는 현재 view revision·연결 상태를 확인하고 최종 pointerup 좌표로 한 번만 명령을 보낸다. 실제 viewport/host 변경은 취소하지만 동일 치수 통지는 유지한다. 오디오 trusted gesture와 공격 presentation 수명/RunController 정산은 기존 소유자를 유지한다. [실행 근거](DEVICE_STABILITY_0.12.2_REPORT.md).

# 0.12.1 정책·표시 수명

- `POLISH0121_VERSIONS`는0.12의 game/save/language/generator/presentation만 확장한다. `polish0121` registry는 새 어휘·secondary lexeme·형용사별 extraposition 정책을 clone에만 적용한다. 기존 버전별 grammar/score/rune/보스/저장 경계를 유지하도록 허용 목록에 새버전을 연결한다.
- parser는 등록 표면형의 실제 품사 후보와 frame binding을 사용한다. `INFINITIVE_ACTOR`와 nominal 증거의 actor/marker/adjective 카드 ID는 for 의미상주어/of 평가대상을 구분한다. 정답 여부·중복 물리카드·보너스 적격은 분리한다.
- presentation은 제출 snapshot을 유지하고 viewport/host 변화 때 복사본 좌표와 진행 중 WAAPI 시간을 복구한다. 원본 카드/상단 view나 Controller 정산은 다시 만들지 않는다. `monsterArt.impactPoint`는 공통 PNG 몸체 배율·접지로 구한 명시적 타격점이다.
- MusicDirector는 새 지역 목표만 즉시 전달한다. AudioManager가 이전 source의 ended와 AudioContext 시계를 기준으로 fade-out→1초 silence→fade-in을 소유한다. epoch/abort/gate 취소로 늦은 로드와 이전 예약을 무효화한다. 같은 곡은 재시작하지 않는다.

[실제 검사·한계](POLISH_0.12.1_REPORT.md). 아래는 이전 구조 기록이다.

# 0.12 학습 정책과 독립 점수 표시

- `LEARNING012_VERSIONS`는0.11 계약의 game/save/language/generator/presentation만0.12로 바꾼다. 다른 수치·보상·룬 정책은 상속한다. `learning012`는 이전 registry를 clone하여 신규 어휘/겸용/긍정 주절 명령문 정책을 추가하며 이전 registry는 불변이다.
- `deck.learningSlotPlan`은 기존 비동사 슬롯을 유지하고8개 동사 자리만 교체한다. FREE는 옛 분포, repair/fallback도 동일한 정책과 실제 평서문 witness 검사를 거친다.
- parser의 명령문 후보는 일반 주절 파싱이 없을 때만 원형으로 만들며 암시 subject는 물리token/node가 아니다. `clauseSubject`가 검증된 명령문 여부를 문형/장막에 전달하고 시제 근거는 별도로 거부한다. plan/work/change는 연결된 lexeme의 등록 표면형 후보만 허용한다.
- `preparationGuide`와 `renderBetween`은 다음encounter를 read-only로 표시한다. `scoreHeat`는 event.after의 tier/dedup/reset만 담당한다. `scoreOverlay`는 clipping 패널 밖/body 또는fullscreen host에 표시하고 cleanup한다. 상태 변경은 기존 RunController 한 곳에서만 수행한다.

[검증과 한계](LEARNING_SCORE_0.12_REPORT.md). 아래는 기존 구조 기록이다.

# 0.11 최종전·클리어 기록 구조

- `FINALE_VERSIONS`는 game/save만0.11.0으로 확장하고0.10.2의 기존 정책을 상속한다. `finalePolicy`가 최종 지역과 확정값/초깃값을 분리한다. 구원정은 `stage.final`에 들어가지 않는다.
- `finaleTasks`는 영구 사본을 이용한 실제 파서 witness로 가능 후보를 구성하고 encounter RNG로 과제를 고정한다. 정답 문자열 표를 production에서 읽지 않는다. `engine/finale`은 주절/문법 증거, Surface 층/HP/회복, 룬 제외 재계산 기여, Deep의 룬 계산 전 해제 제안을 반환한다.
- `finaleCards`는 먼지/지원 빙정 혼합 보존식과 WORD2장 봉인 receipt를, `finaleState`는 과제/전환/공격/저장 참조를 검증한다. 기존 RunController가47보상·마지막 상점·48→49→50·턴 종료·정리를 한 번 커밋한다. Presentation은 확정된 상태만 표시한다.
- `clearLeaderboard`는 실제 최고 공격을 즉시 deep copy하고50완료 근거/QA 제외·동점·플레이어별 Top20을 검증한다. LocalStore는 기존 DB의 profiles/slots에서 완료 원장·개인 최고·순번을 원자적으로 저장한다. 메모리 fallback과 미연결 remote 어댑터는 명시적으로 구분한다. `ui/finale`은 안전한 텍스트로 과제·완료·기기 내 보드를 표시하며 전투 배치를 재설계하지 않는다.

[이번 실제 검사와 한계](TEST_REPORT_0.11.md). 아래 구조 기록은 이전 버전의 변경 근거다.

# 최종 전투 UI 후속 구조

- `responsive.css`는 PC/태블릿에서 같은5영역·중간3열을 유지한다. 화면별 공통 카드폭으로12×2 외곽을 계산하고 각행을 독립 중앙정렬한다. 남는 높이는 상단으로 배분하며 조합대는 늘리지 않는다.
- `cardPager`는 한 줄 폭과 페이지당최대10장을 기준으로 실제DOM의 hidden만 바꾼다. ResizeObserver/viewport listener는 cleanup하며 원정/ID/선택/RNG에는 쓰지 않는다. 페이지 간 체크는 기존Set으로 유지한다.
- `combat.js`는 지역 안내를 적 왼쪽으로 재배치하고 보스 상태를HP근처에 유지한다. 짧은 학습목표와 상세 모달, 확정 점수 연출 경계를 유지한다. `form-dialog`의 그룹 배치만 압축한다.

[실제 검증](TEST_REPORT_FINAL_BATTLE_UI.md). 아래 UI Recovery의 좁은창 상단패널 설명은 역사적 기록이다. 게임 버전·저장·엔진은 변경하지 않았다.

# 0.10.2 UI Recovery 추가 구조

- `sentenceRows`는 물리DOM을12개씩 두행으로 묶고 absoluteIndex를 유지한다. viewport에 따른행수추정·조합대 flex확장을 제거했다. 넓은PC는좌우패널, 보통창/태블릿은상단정보+전폭조합대로 배치한다. 손패/조합대는 같은 CSS card-width/font식이다.
- `RECOVERY_VERSIONS`는 game/save/balance만0.10.2, 나머지0.10.1 정책을 상속한다. `combatBalanceForVersion`의 새24장 snapshot, 같은0.10.0언어에 maxSentenceCards24인 recoveryRegistry, scoreBalanceForVersion의 maxSubmittedCards24를 사용한다. 과거 registry/저장16장과 parser 복잡도 상한은 유지한다.
- 긴관계절 보스의 저장 재검증에서 언어alias가아닌 원정버전 registry를 선택한다. 다이아몬드>=10 계산은 그대로이고 새설명만24장이다. 기존effects/presentation/RunController 단독정산을 유지한다.

[검증과한계](TEST_REPORT_UI_RECOVERY.md). 이하 이전 구조기록은 보존한다.

# 0.10.1 추가 구조

- PATCH0101_VERSIONS는 새 HP/룬/획득/저장 정책만 고정한다. 언어/문법/카드/콤보 registry는 frozen0100을 재사용한다. 기존 RUNES12개는 역사적 계약이다.
- polish0101Runes/runesForVersion, runeEvidence(오류·해금 적격의 실제VP/절/물리사본), filterRuneDropPool(맥락→등급→균등후보)이 계산/획득을 분리한다. 숫자dedup과룬적격근거는분리하고, 공개상품/RNG를저장한다.
- boardLayout는 DOM 직접사본/clientWidth로 열·행만 계산한다. responsive.css는 공통가로규격과 행별세로압축; 조합대페이지없음. viewport는 HTML fullscreen/VisualViewport와 손패·상품페이지, orientation은 휴대기기 세로입력gate만 담당한다. 게임상태/RNG에쓰지않는다.
- comboFeel/scoreEffects는 양수eventID누적과 내부card-motion만 움직인다. 입자48/24상한, effectsOff/reducedMotion정적피드백,cleanup을유지한다. RunController만 상태를커밋하고 기존presentation/watchdog타이밍은유지한다.

[검증범위·한계](TEST_REPORT_0.10.1.md). 이하 기존구조기록은 보존한다.

# 0.10 추가 구조

- `data/corridorPolicy.js`가 확정 HP/빙정 최소량과 검증용 배율/저항을 분리한다. `corridorLanguage`는 frozen0.9를 복제하고 will의 would, can/could만 확장한다. 과거 registry는 그대로다.
- 기존 parser/verbPhrase에 modal·국소 irrealis와 조건절 쌍을 추가한다. `corridorEvidence`는 실제 clause/VP/card/node ID로 `corridorStructures`를 만들고 결과절을 주절로 유지한다. 원시 근거는 보존하고 `scoreableAnalysis`가 같은 근거의 하위 배율만 대체하여 `suppressedScoreEvidence`를 기록한다.
- `starCorridor`는 팩/상점 입장 영수증, `corridorFrost`는 영구 활성 사본 부족량·임시 WORD·기존 witness를 보존한 가시성 교환·공급/소멸 검증을 담당한다. `temporaryCards`가 기존 전투 종료 정리를 재사용한다.
- `normalResistance`는 Grammar→Scoring→Rune→Region 다음의 새 NORMAL 최종 분수 연산이다. pre/post/final/actualHpLoss/overkill을 분리한다. `foresight`는 구조로 증명한 주절 키와 유효 가정법 쌍만 읽어 차단/기억 제안을 반환한다. RunController가 HP/턴/기억을 한 번 커밋하고 Presentation은 표시만 한다.
- 저장 validator는 원정 version/manifest를 고정하고 예견 history의 실제 snapshot을 재분석하여 HP/기억 영수증을 검증한다. 0.9는42경계·저항없음·기존 수치를 유지한다. 명시적 version 집합을 사용하며 문자열 대소 비교로0.10을 판단하지 않는다.
- `tests/helpers/corridor-state`의 지정 상태와 `tools/corridor-candidates`의 자동 플레이는 QA 전용이다. 부속 기대JSON과 QA 문장 생성기를 production에서 import하지 않는다. 새 안내는 고정 검수 데이터이고 편집 중 점수·주절·차단 예측을 노출하지 않는다.

근거와 미검증 범위는 [0.10 실제 보고서](TEST_REPORT_0.10.md)에 기록한다. 아래는 이전 버전 구조다.

# 0.9 추가 구조

기존 Grammar → Scoring → Rune → Stage → Presentation과 RunController 단독 상태 커밋을 유지한다.

- `data/libraryPolicy.js`는 사용자 확정값/검증용 초기값을 분리한다. `libraryLanguage.js`는081의help 포함 registry를 복제한09 view이며 기존파서를 확장한다. legacy registry는 바뀌지 않는다.
- parser의 what NP gap, whether finite child, 검수된 extraposition AP를 `skyEvidence`가 nominalStructures로 직렬화한다. constituent 고유 오류 범위를 쓰며 실제 selected card/node 근거만 libraryTargetEvidence로 전달한다. 지역×1.25는 한 번, 새 독립문법 배수는 없다.
- `game/libraryFrost.js`는09 일반전 manifest·물리사본·가시성·검증을 담당하고 기존 temporaryCards/cleanup을 재사용한다. 영구덱 기준 조건부 공급, 기존witness 밖 교환, 보스공급0을 유지한다.
- `engine/libraryTurnEnd.js`는 순수 receipt를 계산한다. RunController가 공격 피해 뒤/PREPARE에서 최종HP와 receipt를 한 번 커밋한다. Presentation은 damage→turn-end 숫자만 재생한다. restore validator는 actual history/snapshot을 재분석하며 forged/duplicate receipt를 거부한다.
- stage registry/campaign feature는09만9지역을 연다. Stage8완료→Stage9소개→보상후STAGE9_END, profile milestone 및 saved content boundary가 연결된다. 구081은37에서 끝난다.
- versioned rune/rarity policy는 새후보에만194:97:9를 적용한다. 동일longSentence ID, 기존061배율/레벨, 초회예외/고갈 정규화는 유지한다. 카드/운영은 공유희귀도스타일, guide와도감은 고정설명/실제제출기록이다.

실제 근거/미검증은 [0.9 보고서](TEST_REPORT_0.9.md)를 따른다. QA 자연원정 후보기는 tools/에만 있으며 production 정답표나 미리보기 기능이 아니다. 이하 이전 구조 기록은 당시 버전의 설명이다.

## 0.8.1 문법·표시 경계

- `helpUsage`는 frozen0.8 언어 view에 한 카드의 보조 MASS명사 lexeme만 연결한다. 후보는 실제선택surface가help일 때만 추가하고 NP에서 확정된 selectedPos/selectedLexemeId를 피드백·기록에 전달한다. 기존 동사 Form ID와 전투 밖 주품사 탐색은 유지한다.
- `parser.waterwaysRelatives`는 생략 목적격 관계절의 인칭대명사 선행사와 비정형 절의 명사어휘 승격을 차단한다. 정상 명사구/내부관계절/명시관계사를 일괄 차단하지 않는다. Grammar→Scoring→Rune→Stage→Presentation 순서는 그대로다.
- `historicalReceipt`는 이미정산한 구0.8 인장·잿불룡 영수증의 재생 검증 전용이다. 일반SUBMIT에는 사용하지 않는다. 새0.8.1 저장은 patch marker삭제를 거부하고 과거 공격을 재정산하지 않는다.
- 새 생성기0.8.1은28장/have고정 구성에서help만 후보에서 제외한다. 실제 상점도shopEligible을 적용하되 저장된상품/보상은 재생성하지 않는다. 기존 생성기는 그대로다.
- `battleLearningGuide`는37개 고정 교육 항목과 실제stage지역배율을 읽는다. 입력 문장의 정답이나 점수를 계산하지 않는다. 공격 중에는 기존 피드백, EDIT에는 안내를 표시한다. 실제entryGrant가 처음생긴 명령만 획득toast를 낸다.
- UI 상세열기와 장식은 RunState를 변경하지 않는다. cardSize/44px버튼/점수/룬/HP/보스기믹은 유지한다. 상세 검증 및 한계는 [0.8.1 보고서](TEST_REPORT_0.8.1.md) 참조.

## 0.8 관계절·질문·수로도시 경계

- `waterwaysLanguage`와 명시적 `WATERWAYS_VERSIONS`가 0.7 및 이전 registry/점수/완료 경계를 보호한다. 기존 operation 0.7, 룬·상점·보상 0.6.1, generator 0.4, tutorial 0.2.1 정책을 재사용한다.
- parser는 실제 NP 선행사와 절 내부 subject/object/location gap을 연결한다. 새 질문 도치는 물리 카드 인덱스로 처리하고 실제 tokens 배열/카드를 다시 배열하지 않는다. 본동사 Frame과 유한 시제·태는 기존 VP 구조를 사용한다.
- `skyEvidence`는 실제 node/childClause/root/marker/physical ID/자체 오류 범위를 직렬화한다. 질문·간접 질문은 별도 구조이고 관계절은 자동 LINK.CLAUSE가 아니다.
- Scoring은 비교 뒤, LINK 앞에 관계절 계열 ×2를 한 번 적용한다. 지역 ×1.25와 보스는 별개 단계다. `dualRelativeSeal`은 현재 양수 제출의 별개 두 근거를 읽고 HP 바닥·초과 피해를 계산하는 순수 resolver다.
- `ancientWaterways`의 pending choice/entry receipt, 네 번째 shop/history, `waterwaysFrost`의 ANCIENT_WATERWAYS source는 Controller 제안 상태에서만 커밋한다. 기존 설원/먼지 validator를 우회하거나 느슨하게 만들지 않는다.
- 저장은 별도 unlocking receipt를 실제 parser로 재분석해 확인한다. 최근 history 삭제와 receipt 삭제를 같은 것으로 보지 않는다. UI는 확정된 snapshot만 읽고 IMPACT에 HP/인장을 표시한다.
- Stage 8 종료는 `STAGE8_END`이고 storyClear가 아니다. Stage 9는 등록하지 않는다. 기존 원정은 원래 종료 경계를 유지한다.

## 0.7 분사·수동·먼지 경계

- `emberLanguage`는 0.6.1 registry의 독립 view입니다. Sense/frameBindings에 수동 대안과 개별 OC를 등록하며 언어 판정과 콤보 해금을 분리합니다. 기존 ING/PP Form ID와 단어 정의는 그대로입니다.
- VP는 유한 시제·aspect·voice·lexical verb를 분리합니다. 수동의 sourceFrameId와 표면 frameId는 별도이며 NP 수식/OC/진행/완료/동명사는 formUses의 실제 물리 카드/절/대상/범위로 구분합니다.
- 점수 순서에 시간 뒤 수동 ×1.8을 한 번 삽입합니다. NP 분사 수식은 기존 수식 점수, OC는 5형식 점수를 사용합니다. 새 지역 ×1.25와 보스 비늘 정책은 각각 독립입니다.
- 순수 `emberScaleEvent`는 원본 분석과 양수 preBossScore에서 실제 정상 ING/PP를 찾습니다. RunController가 HP와 비늘을 한 번 커밋하고 Presentation은 IMPACT에서 동시에 표시합니다. 저장 validator는 해제 공격을 재분석합니다.
- `temporaryCards`는 source별 dispatcher입니다. 기존 frost 검증을 유지하고 `emberDust`만 Stage7의 OBSTACLE 공급/정리를 담당합니다. HAND/DRAW/DISCARD partition과 영구 activeCardIds를 분리하며 종료 영수증의 임시 ID도 공급 trace와 대조합니다.
- Stage6→7은 완료/소개/입장 경계이며 추가 상점·지급이 없습니다. 새 0.7만 STAGE7_END, 구버전은 원래 완료 경계를 유지합니다. 공용 UI는 state.version을 읽고 저장을 자동 재작성하지 않습니다.

## 0.6.1 운영·문법 정책 경계

- `POLISH_VERSIONS`는 0.6.1 저장 정책을 고정한다. 기본 현재 버전의 별칭과 분리해 다음 버전의 현재 값이 이전 저장에 소급되지 않게 한다. 카드/룬/언어 view 선택은 원정 버전으로 한다.
- `operationSpec`은 종류·연마·수명으로 획득 수/필터/대상 더미/사용 후 목적지를 결정한다. UI·연마·실행·영수증 검증이 같은 정의를 읽는다. WORD의 점수 연마와 OPERATION의 효과 연마는 구분한다.
- Controller가 운영 source를 HAND에서 분리한 제안 상태에서 효과를 해결하고 **마지막에** DISCARD 또는 EXHAUSTED로 옮긴다. 재활용은 deck stream의 균등 비복원 추출, 품사 탐색은 현재 DRAW 순서를 유지한다. 다른 RNG stream·턴·교환은 건드리지 않는다.
- 영수증은 전체 전후 pile/RNG와 카드 snapshot을 보존한다. validator가 같은 순수 이동 함수를 재생해 정확한 물리ID·수량·필터를 확인한다. source 사용 횟수와 EXHAUSTED 집합을 동일시하지 않는다. 연마/수명은 현재 사본 및 고정 빙정 공급 trace와 대조한다. 깨진 WORD는 현재 전투 공격 영수증과도 대조한다.
- Stage4 연결어 choice ID는 run/stage에 고정된다. 선택 대기 저장은 RNG·지급을 바꾸지 않으며 선택 커밋과 지급·상점 생성은 같은 Controller 거래다. 기존 원정의 입장 grant는 기존 경로를 사용한다.
- AP-to gap은 실제 주어·AP·부정사 노드 참조다. 가상 토큰/물리 카드/점수 기여를 생성하지 않는다. 허용된 VP 내부 부사는 lexical verb의 문형·유한 동사·부사 역할을 분리한다. 잘못된 VP만 시간 증거를 잃으며 다른 절은 보존한다. 장막은 점수 해금 전 원본 주절 SVOO 근거를 사용한다.
- 빙정 탐색은 기존 SEARCH 정의의 BATTLE 사본이다. WORD shuffle/첫패 결정 가시성 처리 뒤 HAND에 한 장을 추가하며 만패일 때 결정 아닌 카드를 안정적으로 DRAW 앞에 이동한다. 연마·문장·점수·결정 파괴 대상이 아니며 종료 정리는 EXHAUSTED도 포함한다.
- 테마는 UI 지역 상태에서 파생되며 플레이 정책을 바꾸지 않는다. Presentation은 확정 운영/공격 영수증을 읽어 표시하고 효과를 다시 실행하지 않는다.

## 0.6 비교·빙정 경계

- snowLanguage는 frozen 0.5를 복제한다. 수동 Form/비교 정책만 추가하며 이전 view·0.4 시작덱 생성기·0.2.1 실습·0.3 룬 수치를 바꾸지 않는다. 원정별 언어/문법/점수/보상/학습 버전을 선택한다.
- 기존 bounded NP/AP/AdvP/절 파서에 비교 구성 요소를 연결한다. 실제 marker/head/card 범위와 부모 절을 증거로 남긴다. more/most/enough 수량 및 twice 빈도는 비교 보너스와 분리된다. comboEligibility는 분석 결과를 바꾸지 않는다.
- 수순은 카드 → 정확성 → 완전문장 → 주절 → 시간 → 준동사 → 비교/정도 → 연결 → 수식 → 룬 → 지역 → 보스다. 유리수 단계별 내림과 룬 순서를 유지한다. 설원 ×1.25는 실제 해당 hit에 한 번 적용한다.
- frostCards는 전투별 임시 ID/메타데이터를 제안한다. activeCardIds 영구 보존식과 temporaryCardIds 보존식을 분리하며 제출된 임시 WORD는 shatteredTemporaryIds에 한 번 들어간다. 교환/회수/운영은 일반 WORD 경로를 쓴다. 승리·패배 때 모든 임시 객체를 제거한다.
- 초기 전체 deck shuffle 뒤 안정적인 swap으로 첫패 1장(보스2장), 보스 초기 3개 turnDraw 창에 각1장을 확보한다. 기존 witness를 가능한 한 보존하고 trace에 남긴다. reward/shop/encounter stream과 손패 제한을 우회하지 않는다.
- frostCrystalLock은 원본 분석 coverage·excluded·실제 제출 사본 메타데이터·양수 위력을 읽는다. 비교 hit 유무는 요구하지 않는다. 결정이 남으면 HP1, preventedDamage 별도, overkill0이며 마지막 결정 공격부터 floor0이다. attackId 영수증으로 재적용을 막는다.
- Presentation은 consumedTemporaryCardIds와 보스 before/after를 표시한다. 결정/HP는 IMPACT에 함께 반영하고 재정산하지 않는다. 안정된 새 원정 전투 중 저장은 빙정 위치·깨진 사본·결정 영수증·RNG를 그대로 보존한다. 이전 버전의 저장 허용 정책은 보존한다.
- 0.6만 6지역/27전투/STAGE6_END, 세 번째 상점과 별도 방문 이력을 갖는다. 기존 상점 가격/서비스/누적 제거 및 혼합 보상 확률을 재사용한다. requiredUnlockId가 일반 카드 후보를 실제 필터링한다.

## 0.5.1 Core Polish 경계

- 원정/저장 버전은 0.5.1, 언어·점수·룬 자격·보상·학습 정책은 명시적으로 0.5.0을 사용한다. frozen 0.4 생성기와 GUIDED_VERSION 0.2.1을 유지한다. 새 HP는 stages의 별도 불변 view이며 이전 원정 로드에 소급하지 않는다.
- presentation의 impactFeel은 확정 결과의 읽기 전용 분류다. animateCore와 장식 animate를 분리하며 효과 감소와 OS reduce를 독립 적용한다. 공격체 복제는 inert/aria-hidden이고 finish/cancel이 소유 자원을 회수한다. HP와 보스 외형은 IMPACT에서 함께 갱신한다.
- SKIP_TUTORIAL은 세션·revision·명령ID 확인 후 parked 정상 카드/RNG/stats를 복구하고 기존 _beginBattle을 한 번 호출한다. SKIPPED 종료 이유를 별도 검증하며 completedSteps를 위조하지 않는다. 프로필에는 별도의 skipped version만 더한다. main의 presentationEpoch가 오래된 finish/gate가 새 전투를 덮는 것을 차단한다.
- grammarDisplay는 순서/설명의 표시 데이터다. formView는 대명사의 같은 lexeme/surface만 묶고 모든 alias Form ID를 보존한다. parser/scoring 입력 규칙을 바꾸지 않는다.
- browser-video helper는 Windows WebKit의 한글 영상 출력 경로 문제에 한해 임시 경로로 녹화하고 원래 증거 폴더로 보관한다. 게임 파일 경로와 사용자 데이터에는 영향을 주지 않는다.

## 0.5 추가 경계

- desertLanguage는 campaign04Registry를 복제한다. 단일 ING helper는 형태만 식별하며 역할은 bounded parser의 NONFINITE_PHRASE와 실제 Clause 증거가 결정한다. 신규enjoy/finish/hobby는 보상 풀에만 추가하며 starter는 frozen0.4 generator를 재사용한다.
- skyEvidence의 nonfinitePhrases는 formKind/interpretation/function/실제cardIds/parent/controller/gap/antecedent를 직렬화한다. 안쪽 비정형 VP는 finiteCardId=null이며 시간/골렘 증거에서 제외한다. 안쪽에 실제 유한 관계절이 있으면 그 절만 시간 증거를 제공한다.
- comboEligibility는 원정 시작 해금과 자체 해금의 합집합만 읽는다. 새 SVOC/to/GERUND 배수는 점수자격을 통과한 실제 증거에만 적용한다. 수순은 카드 → 정확성 → 완전문장 → 주절 → 시간 → to → 동명사 → 연결 → 수식 → 룬 → 지역 → 보스다.
- wishDesert가 입장 지급 제안을 만들고 RunController가 소유/사전/이력을 원자적으로 커밋한다. STAGE4_CLEAR는05만 보상생성 전에 세팩을 부여한다. 기존04 종료 사건 시점은 보존한다.
- turnHandSeal은 제안 상태의 실제 턴 경계에만 호출한다. HAND WORD를 activeCardIds 순서로 고르고, 대안이 있을 때 직전 물리ID를 제외한다. 후보있으면 encounter1회, 없으면0회다. 봉인은 여섯번째 카드 더미가 아니다.
- isTurnSealed는 Controller ADD/SWAP guard와 UI의 표시를 공유한다. invariant/저장 validator가 잘못된ID·OPERATION·조합대·미래턴·중복history를 거절하되 정상 DISCARD/DRAW 봉인은 허용한다. 교환/운영 뒤 Undo 경계는 그대로다.
- UI/연출은 확정된 상태와 분석만 읽는다. 금빛 봉인표식은 단어와44px체크를 가리지 않으며 카드 전체 pointer disable을 하지 않는다. 기존 DB/base/저장3슬롯과 RunController 단독 커밋 원칙은 유지한다.

## 0.4 추가 경계

- `skyLanguage`는 0.3을 복제한다. `cardCatalog`에서 WORD와 OPERATION을 구분하며 운영을 가짜 lexeme로 등록하지 않는다. `registryForVersion`과 원정 버전이 생성·언어·점수·상품 정책을 고른다.
- `operations`는 다섯 카드 영역/효과 영수증 제안만 만든다. 탐색 창은 일시적 선택 상태이고 취소는 원정/RNG/Undo를 바꾸지 않는다. RunController만 성공 거래를 커밋하고 효과 표시 중 입력을 잠근다. `operationHistory`를 런타임과 저장 검증에서 공유한다.
- 기존 parser의 NP/AP/PP/AdvP/VP를 확장한 유한 구·절 합성이다. `skyEvidence`는 절 parent/role/frame/finite/time/card coverage와 연결 역할을 만든다. 전체 입력을 소비한 실제 분석만 정답 후보이며 점수·룬·해금으로 대표 분석을 선택하지 않는다.
- scoring 순서는 카드 → 정확성 → 완전문장 → 기준 문형 → 시간 → 연결 → 기존 수식 → 룬 → 지역 → 보스다. `skyShield`는 원본 역할 증거를 사용한다. 생략 that의 점수와 실제 접속사 카드 공략을 구분한다.
- Stage4 입장 지급은 `skyIslands`, 두 상점 저장 계약은 `skyShopValidation`으로 분리했다. 첫 상점은 닫힌 history에 보존하고 새 shopId와 상품을 만든다. 서비스는 방문별, 유료 제거 횟수는 원정 전체다.
- presentation/operationPresentation은 확정 결과를 읽으며 피해·드로우·보상을 다시 계산하지 않는다. clause/connector 시각화는 제출 후에만 보인다. 학습 기록의 없는 점수 기준 절은 null로 직렬화하여 미완성 제출 후에도 프로필 저장이 이어진다.
- 해금 프로필과 진행 중 원정 baseline은 분리한다. 과거 도감의 교육 보기 재검토는 원래 집계와 점수를 유지한다. 고정 설명은 데이터이며 번역 API/서버/외부 AI는 없다.

## 0.3 추가 경계

- timeLanguage는 0.2.2 registry를 복제해 새 형태/가산성/will을 추가한다. registryForVersion과 run.version이 실행 정책을 선택하며 기존 registry를 변형하지 않는다.
- verbPhrase는 WILL → perfect HAVE → progressive BE → 본동사 순서를 기존 predicate 탐색에 연결한다. 기존 NP/AP/PP/관계절/to절과 작업량 한도를 재사용한다. 마지막 본동사 Frame, 첫 유한 동사 일치, VP 카드 범위·절 식별·시간 증거를 분리한다.
- Scoring은 +30/문형/시간 4효과를 유리수 순차 내림으로 적용한다. comboEligibility는 실제 분석을 보존한 채 효과 자격만 거른다. 룬은 순서대로 적용하고 운석은 contributingCardIds만 센다.
- timeGolem은 원본 시간 증거와 동결한 활성 부위 하나로 순수 제안을 만든다. phaseExcess와 actualHpLoss를 분리한다. RunController만 카드/턴/HP/부위/보상/프로필을 커밋한다. invariant와 저장 validator가 역순/불일치 부위를 거절한다.
- Presentation은 확정 resolution을 읽는다. 골렘 막대/HP/외형은 IMPACT에 함께 바뀌고 중간 파괴 읽기 시간을 둔다. finish/cancel은 게임 상태를 재정산하지 않는다.
- 룬 버튼·드래그·키보드는 REORDER_RUNES로 합류한다. 거래/실습/연출 중 잠금, scroll/blur/escape/cancel 정리를 공유한다. 시작 자원은 battle rules snapshot에 남으며 재정렬로 다시 지급하지 않는다.
- 새 learning record는 동사구 전체 V와 시간 역할, phaseExcess를 보존한다. 과거 교육 재검토는 집계를 재계산하지 않는 보기 계층이다.

## 0.2.2 추가 경계

Grammar는 원정 해금과 무관한 전체 입력 구조 증거를 만든다. 기존 NP/AP/PP를 재사용하는 제한된 relative/nonfinite 재귀와 전체 Sense 후보를 탐색하고 고정 우선순위로 한 분석을 선택한다. Scoring 전에 comboEligibility가 점수 자격을 고른다. 원래 분석과 scoreableHitIds를 함께 보존하며 잠긴 문형을 다른 문형으로 치환하지 않는다.

새 INVALID_CORE 결과는 mainFrameId=null, scoreTimeline=[], finalPower=0, consumeTurn=true인 명시적 schema다. 룬/지역/보스/처치 계산에 들어가지 않는다. RunController는 분석과 profile event 제안까지 성공한 후 상태를 커밋한다. zeroReason은 INCOMPLETE_SENTENCE/ACCURACY_ZERO/BOSS_BLOCKED를 구분한다.

learningRecords는 영어 Snapshot·역할 범위·정확성·실제 효과·위력/피해를 기록한다. 완전한 문장 대표는 별도 firstComplete/bestComplete이며 부분 오류·실패는 최근 제출에 남는다. 교육용 재검증은 원 집계·경제·RNG를 바꾸지 않는 버전 1회 overlay다. 고정 문법 설명과 형태별 대명사 뜻은 grammarGuideData에 있다.

## 0.2.1 추가 경계

- guidedTutorial.js는 고정 28장, 보관한 일반 덱/RNG, 세션·시도·cue·revision 검증을 제공하고 커밋은 RunController만 수행한다. 두 공격은 기존 Grammar → Scoring → Stage 경로로 30/87을 계산한다. 완료 직전 정상 덱을 원자 복원한 다음 기존 보상 생성기를 호출한다.
- presentationClock.js는 활성 애니메이션 시간만 센다. 사용자 설명 gate와 숨겨진 탭 시간은 watchdog 예산에서 제외한다. guided 중단은 FINISH를 호출하지 않고 같은 확정 resolution 재생 또는 재시작/나가기를 제공한다. 공격 ID에는 실습 시도 번호를 포함한다.
- guidedCoach.js는 실제 DOM rect/ResizeObserver에 맞춰 안내를 배치한다. 카드 선택 체크는 본문과 분리된 44px footer 버튼이다. 충돌 강도는 finalPower/고정 최대 HP, 처치 여부와 독립적이다.
- 새 game/save/language/tutorial/presentation 계약은 0.2.1. grammar/balance/reward/meaning/runes와 shop schema는 0.2.0, generator는 0.1.1을 유지한다. registryForVersion은 0.2.0 view도 별도로 보존하여 fast가 이전 후보에 들어가지 않는다.
- 수동 저장은 실습 T01과 완료 후 기존 안전 지점만 허용한다. 진행 중 실습/gate는 저장할 수 없다. 시작 저장의 보관 덱·RNG는 로드 때 재생성하지 않는다.

# 센텐스 발라트로 0.2 구조

Vanilla JavaScript ES Modules + Vite 구조를 유지한다. 외부 API·AI·Firebase를 런타임에 호출하지 않는다. Grammar → Scoring → Rune → Stage → Presentation 경계를 유지하고 `RunController`만 실제 원정 상태를 커밋한다.

## 모듈과 소유권

| 경로 | 책임 |
| --- | --- |
| `src/main.js` | 초기화·화면 전환·개인 프로필·저장·UI 명령 연결 |
| `src/contracts.js` | 직렬화·버전·정수·ID·복사/동결 계약 |
| `src/data/language/{seed,index}.js` | Lexeme/Form/Sense/Frame/Card, 현재와 레거시 registry view, 문장 스냅샷 |
| `src/engine/grammar/{index,parser}.js` | 등록 형태·NP/PP 합성·전체 입력·오류/역할 증거·대표 분석 |
| `src/engine/{scoring,numeric}.js` | 실제 카드 기여·감점·문형/수식 점수·안전 정수와 유리수 |
| `src/data/runes.js`, `src/engine/runes.js` | 기본10+토파즈 정의·원정 자격·위→아래 적용·운영 규칙 스냅샷 |
| `src/data/{stage1,stage2,stages}.js` | 3+4 전투 데이터·버전별 지역 view·encounter·장막 초기 정의 |
| `src/engine/stage.js` | 룬 이후 지역/장막·HP·오버킬·상태 변경 제안 |
| `src/game/runController.js` | 명령/revision 검증·제안 복사본 커밋·정산·지역·상점·완료 |
| `src/game/deck.js` | 28장 시작 덱·실파서 witness·첫패·드로우·교환 |
| `src/game/rewards.js` | 버전별 고정 보상·현재 지역 후보·대상 선택·중복 방지 |
| `src/game/shop.js` | 항구 1회 입장 재료·고정 상점·원자적 구매/서비스 제안 |
| `src/game/{rng,invariants}.js` | 분리 시드 스트림·전투 카드 보존·자원 한도 |
| `src/services/localStore.js` | 기존 IndexedDB·수동3슬롯·저장 검증·개인 기록 멱등 사건 |
| `src/engine/meaning.js`, `src/data/koreanSenseTemplates.js` | 영어 분석을 읽는 작은 한글 참고; 점수로 역방향 의존 없음 |
| `src/game/tutorial.js`, `src/ui/tutorial.js` | 실제 성공 행동 안내·독립 재연습 |
| `src/engine/presentation.js` | 확정 이벤트의 숫자·문법/IO/DO·룬·장막·타격 재생 |
| `src/ui/{combat,progression,shop,overlays,sandbox}.js` | 화면과 모달·입력; 상태 변경/추첨/점수 계산은 Controller/엔진에 위임 |
| `src/services/{audio,assets}.js`, `src/ui/styles.css` | 합성 효과음·상대 자원/fallback·기존 반응형 배치 |

## 공격 계약

1. 편집 UI는 물리 카드 ID와 선택 형태만 바꾼다. 제출 전 Grammar/Scoring을 사용해 정답·점수·역할을 미리 표시하지 않는다.
2. 제출 시 `SentenceSnapshot.orderedTokens`를 고정하고 원정 버전의 registry로 분석한다. surface는 등록된 Lexeme/Form과 일치해야 한다.
3. Grammar는 실제 ID에 연결된 nodes/clauses/roles/hits/issues/coverage를 반환한다. SVOO는 NP(IO)+NP(DO)를 합성하며 두 NP의 전체 범위와 head 역할을 기록한다.
4. `VALID`/`VALID_WITH_ISSUES`에만 카드/감점 → 완전문장 → 주절 문형 → 수식 → 룬 → 지역 → 보스 → 최종 순으로 계산한다. 의미 참고·가격·HP는 문법 판정에 들어가지 않는다.
5. Stage는 HP 및 장막 before/after와 `proposedStateEffects`를 반환한다. Controller는 공격 ID·revision·전투 ID를 확인해 피해·사용 카드·턴·장막·기록을 한 번 커밋한다.
6. Presentation은 같은 타임라인을 읽는다. 장막은 해제 이벤트에서, HP는 타격에서 표시한다. 종료/skip/watchdog은 표시를 final 상태로 수렴시키고 `FINISH_PRESENTATION`을 한 번 호출한다. 피해를 다시 적용하지 않는다.

`ScoreEvent`는 before/after·연산/피연산자·출처·증거·카드 ID·한글 표시문을 가진다. 배수는 `{num,den}`이며 단계마다 내림한다. 안전 정수 범위를 벗어나면 기술 오류로 거절한다. 최종위력·실제 HP 감소·오버킬을 구분한다.

Stage 1은 기본 1~3형식 ×1.25, Stage 2는 주절 SVOO ×1.25다. SVOO 자체는 ×2, 토파즈는 인정된 주절 SVOO에 한 번 ×1.5/×2/×2.5다. 항구 보스 `bossMechanic={id:'SVOO_VEIL',active,multiplier:{num:1,den:4}}`는 비SVOO를 감쇠하고 첫 SVOO부터 해제된다. 합성 면역은 명시적인 테스트 옵션이며 실제 적 데이터와 분리한다.

## 상태 전환과 카드 보존

새 원정의 지역 진행은 `BATTLE → REWARD → BETWEEN_BATTLES`를 기본으로 하며 초원 최종 보상 뒤 `STAGE_CLEAR → STAGE_INTRO(stage.02) → SHOP → BATTLE`로 연결한다. 항구 최종 보상 뒤에만 `CONTENT_COMPLETE/STAGE2_END`가 된다. 구버전 원정은 `STAGE1_END`로 종료한다.

`RunState`는 순수 직렬화 값이다. Controller는 current를 복사한 proposed state에 helper를 적용하고 불변 조건을 만족한 결과만 커밋한다. 무효 명령·취소·대상 선택 대기·엔진 실패는 실제 자원·RNG를 보존한다. UI 모달 상태·체크 Set·타이머는 RunState에 넣지 않는다.

전투 중 `activeCardIds`의 모든 카드는 DRAW/HAND/SENTENCE/DISCARD 중 정확히 한 곳에 있다. 형태 선택은 sentence slot에 저장하며 CardInstance의 영구 속성이 아니다. 지역 전환 때 기존 combat을 닫고 `combat=null`인 항구 소개/SHOP에서 입장·구매·제거를 수행한다. 상점 종료 때 변경된 전체 소유 덱으로 새 piles를 만든다.

공격 룬은 제출 시 순서·레벨을 스냅샷으로 사용한다. 운영 룬은 `_beginBattle`에서 한 번 `combat.rulesSnapshot`으로 계산한다. 전투 중 재배열은 손패·교환 자원을 다시 지급하지 않는다.

승리 정산은 원정/전투별 settlement ID, 보상은 offerId/choiceId, 상점은 shopId/itemId·purchased/used 및 Controller의 commandId/revision으로 중복을 막는다. Stage 1 milestone/해금은 새 원정 보스 보상 생성 전에 적용하며 프로필과 원정에 각각 멱등 반영한다. Stage 2 완료는 별도 기록이며 전체 스토리 클리어·다회차·난이도 해금을 발생시키지 않는다.

## 입장·상점·후보 자격

`grantStage2Entry`는 현재 덱의 실제 SVOO binding을 보고 없으면 give, 선택된 대표 경로의 to/for가 없으면 그 연결 카드만 더한다. 지급은 `entryGrants['stage.02']`에 고정한다. 최대2장 후 bounded 실제 문법 witness를 검사하며 부족하면 경고한다. 이후 제거/거절·로드·재표시는 지급을 재실행하지 않는다.

`createShop`은 입장 처리 뒤 룬1+카드2와 가격을 저장한다. 지역 관련 카드1칸/전체 구현 풀1칸이며 같은 등급 안 fallback trace를 남긴다. 상품 추첨은 `rng.shop`만 쓴다. `buyShopItem`/`useShopService`는 전체 거래를 검증한 뒤 제안 복사본의 재화·instances·소유 목록·사전·구매/서비스 이력을 함께 바꾼다. `closeShop` 후에는 재방문하지 않는다.

기본10룬은 항상 후보이고 토파즈는 새0.2 원정의 `runStartUnlockBaseline ∪ runOwnUnlocks`에 실제 ID가 있어야 한다. runtimeReady와 최대레벨·manifest도 필터링한다. 공개된 보상/상점은 이후 해금으로 바뀌지 않는다. `registryForVersion`은 레거시 카드/언어 범위를 원래 순서로 제공하여 이후 보상의 후보와 RNG 사용을 보존한다.

## 저장·버전·난수

IndexedDB는 `sentence-balatro-v0-1`, version1, `profiles`/`slots`를 유지한다. 프로필 ID와 표시명은 분리하며 수동3슬롯의 transaction 완료 후 성공을 알린다. 새 원정 버전은0.2.0, 기존0.1.0/0.1.1은 원정 내용·완료 경계를 자동 확장하지 않는다.

안전 지점은 초기 전투·고정 보상·전투 사이·STAGE_CLEAR·안정된 SHOP·CONTENT_COMPLETE이다. 항구 소개 단계에서는 저장을 열지 않고 입장 후 SHOP에서 저장한다. 대상 모달/거래 중·공격 연출 중 저장하지 않는다. shop combat=null은 정상이다. 저장에는 manifest·입장 이력·상품/가격/구매·서비스 사용·paidRemovalCount·장막·RNG가 들어간다. 복원은 셔플·상품/보상 추첨을 반복하지 않는다.

`VERSIONS`는 game/save/language/grammar/balance/reward/meaning/runes를0.2.0으로 기록하고 동작이 유지된 generator/tutorial/presentation 계약은0.1.1을 유지한다. 단계별 version 문자열은 실제 관련 모듈이 보고하며 구버전 공격의 언어 context는 registry view에서 온다.

RNG는 `mulberry32-fnv1a-v1`의 deck/reward/shop/encounter 네 stream이며 state/cursor를 저장한다. runId는 식별자이고 seed에 섞지 않는다. 동일 버전·설정·초기 해금·선택·RNG에서 재현한다. UI/도감/취소/visual 효과는 게임 RNG를 소비하지 않는다.

## 검증과 변경 위치

수치 변경은 `data/balance.js`, 새 지역 HP는 `data/stage2.js`, 상점 가격은 `game/shop.js`의 `SHOP_BALANCE`에서 이뤄진다. 이번 항구 HP·가격은 명세 초깃값 그대로다. 어휘·Sense·형태를 늘릴 때는 실제 Parser 예문과 capability/레거시 검사를 함께 추가한다. 학생 UI와 Presentation은 계산값을 다시 만들지 않는다.

`tests/stage2-shop.test.js`, `tests/v02-progression-storage.test.js`, 새 언어·연출 테스트가 실제 모듈을 연결한다. 과거 main의 레거시 보상 golden fixture는72개 후보·RNG 사례를 고정한다. 10,000 시작 덱은 `simulate-decks`, 실제 명령 완주는 `simulate-runs`, 정상 초원 후 입장400시드는 `simulate-entry`가 담당한다. UI 합성 배치와 production 실제 7전투는 별도 브라우저 검사다. 정확한 실행 상태와 한계는 `TEST_REPORT_0.2.md`를 따른다.

`data/roadmap.js`의48전투·상점6회·미래 룬은 후속 메타데이터다. 활성 지역 registry에 미래 전투를 합치지 않는다. `.github/workflows/deploy-pages.yml`은 기존 main 비PR 배포 조건을 유지하며 이번 작업에서 Pages 설정이나 main을 변경하지 않는다.

설원 접근성 선택: 새 Stage 6에서만 기존 createBattlePiles의 focusFrame을 frame.svc.adj로 요청한다. 현재 덱에 가능한 실제 문장 witness가 있으면 우선하고, 없으면 기존 다른 문형 fallback을 따른다. 이는 고정 문장/카드 생성이 아니며 조합대는 비어 있다. 이후 빙정 swap은 그 witness를 가능한 한 보존한다. Stage 1–5와 기존 원정은 이 경로에 들어가지 않는다. 비교 표지만 빨리 나오고 실제 형용사 서술 재료가 6턴 범위 밖에 남는 접근성 문제에 대한 구현 선택이며, 명세의 HP/피해/공급 수량을 변경하지 않는다.
