# 0.9.9 베타

[패치 결과와 재현 명령](beta099/REPORT.md) · [룬 원화](RUNE_ASSET_MANIFEST_0.90.9.json)

- 앱 0.90.9는 0.9.8 문법 패치를 포함한다. 신규 원정에서만 `balance.099.v1`을 고정한다. 과거 저장을 읽으며 추가하면 이미 정산된 공격과 공개된 상품이 달라진다.
- 점수 자격은 1전부터 열려 있다. 입장, 재료, 쉼표, 학습 안내에는 원정의 실제 진행도를 사용한다. 신규 룬은 장미석, 월장석, 핑크다이아몬드다. 상점에서는 매물 강화 여부를 먼저 확인한다.
- 장비 최적화 실험과 자동 원정 결과는 분리했다. 다음 검수에서는 교환과 장비 선택이 다른 실제 플레이로 27·37전의 난도와 후반 고점 빈도를 확인한다. 실물 휴대기기의 음향과 진동은 미확인이다.

# 0.9.8 베타

[검증 결과와 재현 방법](beta098/REPORT.md) · [검수 원문 64건](beta098/review64.csv) · [구현 후 생성 문장](beta098/fresh96.csv)

- 앱 버전은 0.90.8이며 새 제출에는 grading.098.v1을 사용합니다. 기존 원정과 확정된 공격의 버전은 유지합니다.
- 병렬절의 개별 근거, 명령문 교정, 동사 결합과 형태 선택을 점검했습니다. 이전 원정의 보스·룬·경제·난이도 계약은 그대로입니다.

# 0.9.7 베타

[검사 기록과 재현 방법](beta097/REPORT.md) · [문법과 보스](beta097/GRAMMAR.md) · [입력](beta097/INPUT.md) · [연출](beta097/FX.md)

- 새 공격은 `grading.097.v1`로 분석한다. 저장된 공격은 제출 당시 규칙을 사용한다. 보스·난이도·시작 덱·어휘·경제·순위표는 이전 계약을 유지한다.
- 명령절, 의문사 주어와 어순, 병렬 간접의문문, 당위절, 상관 비교급의 판정과 문법 보너스 근거를 함께 검토했다.
- 터치 드래그 다음 탭과 브라우저가 뒤늦게 전달하는 클릭을 구분한다. 타격 진동은 기본 꺼짐이며 지원하는 기기에서만 선택할 수 있다.

# 0.9.6 베타

[실행 결과와 남은 확인](beta096/REPORT.md) · [장비와 첫 손패](beta096/DECKS.md) · [기기별 화면](beta096/UI.md)

- 새 원정만 `boss.096.v1`과 `starter.096.v1`을 사용한다. 이전 원정의 HP, 봉인 수, 과제, 열린 상품과 보상은 원래 정책대로 유지한다. `grading.095.v1`과 두 순위표는 그대로다.
- 선택한 시작 덱은 프로필에, 실제로 사용한 덱은 해당 원정과 기록에 남는다. 해금 연출 확인이 실패하면 같은 프로필로 다시 확인할 수 있다. 과거 기록을 복원해도 새 사본은 지급되지 않는다.
- 새 순위 부가정보 규칙은 로컬 에뮬레이터에서 검사했다. 운영 적용은 별도 승인 대상이다. [적용 순서와 복구 절차](beta096/REPORT.md#운영-순서와-복구)를 먼저 확인한다.

# 0.9.5 베타

[검증 및 운영 인계](beta095/REPORT.md) · [이전 0.9.4](beta094/REPORT.md)

새 프로필로 시작해 두 난이도를 모두 확인하려면 `node tests/beta095-journey.mjs`를 실행한다. 초급 고정 입력 두 묶음은 최종 3전에서 각각 저장 후 복원한다. 일반 원정은 전투 중 난이도를 바꾸지 않는다. 공용 순위의 신규 경로는 운영 규칙을 별도 검토한 후 활성화한다. 기존 보드는 이관하지 않는다.

# 0.24.0 문장 판정과 전투 경험

이 버전에서 새로 시작한 원정은 `contentManifest.languagePolish024`와 `config.shopFlowPolicy = SHOP_BEFORE_ENTRY_V2`를 사용한다. 기존 저장을 불러올 때 두 값을 채워 넣지 않는다. 상점에서는 상품 생성에 필요한 조건만 조회하고, 실제 입장 지급과 선택은 퇴장 뒤의 덱으로 처리한다.

넓은 전투 화면에서는 터치 유무와 레이아웃 분기를 분리한다. 조합대 이동은 움직일 사본을 제외한 순서로 한 번만 계산한다. 1배속의 점수 이벤트 간격은 카드 273ms, 기본 문형 286ms, 문법과 룬 296ms다. [통합 검증 및 재실행 안내](V024_REPORT.md)를 참조한다.

# 0.23.2 공격과 화면 전환

새 공통 박자는 260ms다. 1배속에서 집결은 위력에 따라 600/680/750ms, 돌진은 400ms다. 룬 이동은 직전 박자의 마지막 150ms에 겹친다. 원본 카드는 복제본과 움직임이 준비된 동안에만 숨긴다. 전투 중 화면 크기가 바뀌면 몬스터 타격 좌표를 우선한다.

저장 가능 여부는 계속 `canSaveRun`이 결정한다. 저장이나 사전을 사용자가 닫으면 같은 원정의 미선택 보상에 한해 복귀한다. 넓은 화면의 연마·제거도 선택과 실행을 구분한다. 준비 화면에서만 몬스터 표시 크기를 조정했다.

[전후 영상, 검증 결과와 남은 실기기 확인](FINAL_POLISH_0.23.2_REPORT.md)을 참고한다.

# 0.23.1 점수 리듬과 플레이어 QA

1배속에서 SCORE는 종류와 관계없이 180ms다. 비행은 직전 SCORE에 포함한다. 룬이 첫 사건이거나 가이드의 읽기 확인 직후라면 짧은 예비 비행을 둔다. 연쇄 중에는 기존 모바일 24개·PC 48개 한도 안에서 도착 파동과 다음 비행을 우선한다. 위력 확정과 충돌의 시간, 판정과 정산은 유지한다.

마지막 will 제거 안내는 3지역 입장 지급을 받은 뒤 골렘 전까지 기존 제거 확인창에만 표시한다. 명령 승인 조건은 그대로다. 후반부 자연 진행, 학생 기기와 스피커는 [검증 보고서](PLAYER_QA_SCORE_RHYTHM_0.23.1_REPORT.md)의 미확인 범위를 확인한다.

# 0.23.0 연쇄 점수 연출 인계

실제 공격의 점수 사건과 순서는 그대로 둔다. 카드 기본점은 음계를 진행시키지 않고 문법과 룬으로 증가한 사건만 한 단계씩 올린다. 같은 룬도 각 사건마다 반응한다. 지역 배율은 현재 음정을 유지한다. 감점 뒤에는 낮아진 점수를 바로 표시한다.

점수 재생을 변경할 때는 `tests/score-crescendo023.test.js`, `tests/score-crescendo-audio023.test.js`와 연쇄 재생·최대 확대 브라우저 검사를 함께 확인한다. [시간 설정, 비교 자료와 한계](SCORE_CRESCENDO_0.23.0_REPORT.md)

# 0.22.2 최종전 음악 인계

최종 상점은 10지역 곡을 유지한다. 최종 지역 첫 소개와 48전 파노라마가 같은 `STAGE_INTRO`이므로 실제 첫 준비 화면을 연 경우에만 `firstPreparation.current`를 음악 선택에 사용한다. 이후 준비 화면은 진행 중인 원정의 다음 전투, 전투 중에는 `enemyState.enemyId`가 기준이다. 화면만 바뀌고 곡이 같으면 재요청하지 않는다. [실제 소스 시각과 재현 방법](FINAL_BATTLE_STABILITY_0.22.2_REPORT.md)

# 0.22.1 이미지 선로딩 인계

기준은 0.22.0 `594d0541`이다. `scenePreloadPlan.js`가 원정의 현재 진행 위치에서 다음 장면 하나를 고른다. 새 이동 경로가 생기면 이 선택기와 `tests/image-preload0221.test.js`의 경계 검사를 함께 갱신한다. 장면을 정하려고 컨트롤러를 실행하거나 미래 보상을 만들지 않는다.

`sceneAssets.js`가 기존 등록부에서 경로를 찾고 `imagePreparation.js`가 현재 화면과 저우선순위 작업의 Image 참조를 공유한다. 화면 정리 때 반환된 함수를 호출한다. 한 번 시작한 브라우저 요청이 뒤늦게 끝나도 다음 예약은 현재 소유자만 할 수 있다. 상태별 골렘 원화는 `monsterArt.js`가 실제 파괴 플래그로 교체한다. 서비스 워커·일괄 다운로드·운영 성능 수집은 추가하지 않았다. [측정 방법, 범위와 제한](IMAGE_PRELOAD_0.22.1_REPORT.md)

# 0.21.1 인계

앱 표시만 0.21.1로 올렸다. 저장 시점은 원정 ID와 revision으로 비교한다. 랭킹 참여 설정과 전송 영수증은 이 브라우저의 기존 명예의 전당 저장소에서 관리한다. 여행자의 요청과 일치하는 응답만 등록 상태에 반영한다. 전신 효과는 monsterArt가 선택한 자세와 bossArena의 확정된 방어 상태를 공유한다. [검사 범위와 비교 화면](RELEASE_POLISH_0.21.1_REPORT.md)

# 0.21.0 보스 연출 인계

전투 판정과 저장 형식은 유지한다. `src/ui/bossView.js`가 전투 화면 수명에 맞춰 표시를 관리하고 `bossFeedback.js`가 확정된 공격 전후 상태와 영수증을 읽는다. 원화에 붙은 표식은 기본·피격 자세를 별도로 맞춘다. 손패 봉인은 사본 ID, 룬 사슬은 룬 인스턴스를 따른다. [이미지 경로, 좁은 화면 처리, 검증과 복구 방법](BOSS_DIRECTION_0.21.0_REPORT.md)

# 0.20.2 브랜딩 인계

로비 하단 문구와 표시 버전, 설치 아이콘만 변경했다. 원본 [atlas-cards.svg](../public/icons/atlas-cards.svg)를 수정하면 기존 Playwright Chromium 환경에서 `node tools/export-card-icons.mjs`로 PNG 6개를 만든다. 마스크용 그림은 캔버스 중앙의 지름 80% 원 안에 들어가는지 검사한다. 앱 ID·시작 경로, Firebase와 배포 설정은 유지한다.

# 0.20.1 화면·조작 인계

PR #57 병합본 `882e5c9`에서 앱 표시 버전만 올렸다. 전당은 한 세션 안에서 공용 목록을 한 번만 요청하고, 기기 기록은 기존 저장소에서 읽는다. 내 기록은 로비의 현재 규칙과 진행 중인 원정의 규칙을 구분한다. 원정 종료 저장·공격 원문·실제 거래와 교환은 기존 경로를 유지한다. [검사별 범위와 한계](UI_POLISH_0.20.1_REPORT.md) · [화면 비교](review/v0.20.1/README.md)

# 0.20.0 The Last Sentence 인계

기준 main `1d18c15720aa10b362f8f89c2871f1ba098862bd`(PR #56), 브랜치 `codex/v0.20.0-the-last-sentence`. 앱만 0.20.0이며 원정/저장 0.14.0, language/generator 및 어휘 0.19.0, 기존 연마/랭킹 정책은 유지한다.

`FINISH_PRESENTATION → 기존 개인/완료 기록 저장 → endingEligibility → 읽기 전용 endingModel/endingSequence/ending view` 순서다. 지정 덱 QA는 자동 엔딩 대상에서 제외하고 결과의 수동 다시보기로 표시를 검수한다. 이미 저장된 다시보기는 상태·RNG·기록을 재정산하지 않는다. 결과 화면에서 명예의 전당/기기 기록을 왕복할 때 완료 원정과 엔딩 곡을 유지한다. 최종 닫기만 로비로 이동한다.

신규 원본 7개만 적용했다. 기존 50종 몬스터와 배경 원본은 미변경이며 21개 좌우반전은 엔딩 전용 표시 메타데이터다. 오디오 전환은 기존 manager의 fade-out → 1초 무음 → fade-in을 사용한다. 로비의 4분할 어휘 선택은 기존 enum이며 모바일 버리기 모드도 기존 EXCHANGE 명령만 한 번 보낸다.

[명세](../spec/v0.20.0/SyntaxAtlas_v0.20.0_Codex.md) · [실행 결과/증거/미검증](THE_LAST_SENTENCE_0.20.0_REPORT.md). 공개 Firebase 연결·main 병합·배포는 이번에 하지 않는다.

# 0.19.0 어휘 확장 인계

기준 main은 `ddb0162c861df91339582bb041295378f873369f`(v0.18.6 / PR #55 병합), 작업 브랜치는 `codex/v0.19.0-vocabulary-pools`입니다. 앱 0.19.0의 새 원정만 `vocabulary.0.19.0`과 language/generator 0.19.0을 선택합니다. game/save/campaign 0.14.0과 기존 점수·플레이 피드백 정책은 그대로입니다. 과거 어휘 레지스트리를 수정하거나 진행 중인 저장을 자동 승격하지 않습니다.

새 독립 카드 47종, 주품사 난이도 이동 11종, 다품사 13종의 고급 이상 희귀도 정책을 연결했습니다. clean·dream·picture는 같은 물리 카드 안에서 문맥으로 품사를 판정하며 picture의 기존 명사 ID는 유지합니다. 신규 공급 제외 4종(information·technology·environment·interesting)과 기존 제외 2종(look·room)은 새 원정 공급에만 적용합니다. like의 동사 용법과 기존 튜토리얼 전용 덱, 시작 28장·고정 동사 슬롯은 보존합니다.

구현 명세는 [원본 요청서](../spec/v0.19.0/SyntaxAtlas_v0.19.0_Codex.md), 실제 검수와 한계는 [v0.19.0 보고서](VOCABULARY_0.19.0_REPORT.md)를 따릅니다. 기대 사례와 실행 결과를 구분하며 main 병합·Pages 설정 변경·공개 배포는 수행하지 않습니다.

# 0.18.6 전투 타격감 인계

기준 main `20c82c4be50f1f64426ebd322d1249916feed965`(PR #54), 브랜치 `codex/v0.18.6-combat-impact`. `impactProfile`은 확정 AttackResolution의 표시 전용 데이터다. `createCombatImpact`는 무대와 HUD 제외 clip 안에서만 그린다. `monsterArt`의 기존 fitting 아래 별도 반동 wrapper가 IMPACT 자세를 멈추고 RECOIL 때 해방한다. 같은 기존 AudioManager에서 발사/충돌 음향과 BGM 임시 duck을 처리한다.

앱 0.18.6만 갱신한다. 원정·언어 0.14.0, `word-polish.0.18.5`, 구저장·영수증·랭킹 정책은 유지한다. [명세 시작값·실측·검사 결과](COMBAT_IMPACT_GAME_FEEL_0.18.6_REPORT.md). main 병합/배포는 별도 승인 사항이다.

# 0.18.5 카드·희귀도 인계

기준 main `f53a28b9399f2e4c43bac3ddcf906c44a3601334`, 브랜치 `codex/v0.18.5-card-refinement-rarity`. `cardRefinement0185`의 pointer 없는 별도 레이어로 프레임/세공을 그린다. 손패·내 덱·보상·상점·더미는 희귀도 표시, 조합대는 생략한다. 내 덱은 실제 소유 목록이며 사전과 분리했다.

새 원정 `word-polish.0.18.5`만 희귀도 기본 점수 10/15/20을 적용한다. 기존 `word-polish.0.18.1`/정책 없는 저장을 승격하지 않는다. 언어/원정 버전 0.14.0, 카드 정의와 희귀도/획득 풀은 유지한다. 신규 튜토리얼의 실제 점수 60/126, 이전 정책 40/126을 함께 검사한다. [실측·검증·정식 랭킹 활성화 전 과제](CARD_REFINEMENT_0.18.5_REPORT.md). main 병합/배포는 사용자 디자인 확인 후 별도다.

# 0.18.4 UI Hotfix 인계

최신 main `20d2cc8cfd3146ad34b51b6f9a91324a506da129`에서 시작했다. 앱·원정·언어·저장 버전은 그대로다. 카드 장식/별만 철회하고 portable 상세/선택 분리와 페이지·조합대 정책을 유지한다. `cardPolish0184.css`는 입력 겹침 보완만 남기며 기존 styles가 카드 paint를 담당한다. 보너스 안내는 summary/actions 두 행이다. `monsterArt`의 max-height:340px 가로 전투에만 실물 높이 상한을 적용하며 준비 화면의 크기 정책은 건드리지 않는다. [실제 검증](UI_HOTFIX_0.18.4_REPORT.md).

# 0.18.4 Cross-device UX & Card Polish 인계

기준 main `18042597e4190303e5cbf270f61e1c4c491946e1`, 브랜치 `codex/v0.18.4-cross-device-card-polish`. 앱0.18.4만 변경하며 원정·언어·점수·연마·저장 정책은 기존대로다. 실제 저장소 이름 `YEOMT/SyntaxAtlas`와 Pages `/SyntaxAtlas/` HTTP200을 확인해 공식 링크/manifest의 대소문자를 맞췄다. 소문자 경로는404였으며 이번 작업은 이름 변경·main 병합·배포를 수행하지 않는다.

가로 휴대폰은 같은 runePanel을 자원 아래, 같은 guide를 HP 아래로 이동한다. 회전 시 기존 노드와 상태를 복원한다. `handPager0184.css`와 viewport의 실제 글꼴 폭 계산이 가로10/좁은화면·장문 fallback, PC최대14, 기존 세로5/6을 분리한다. `cardPolish0184.css`는 기존 카드 내부에 희귀도 금속선과 실제 연마 단계별 별만 표현한다. 목표 문법은 전체 정적 보너스 조건을 유지하고 보스 기믹은 기존 공략창에 모은다. [실행 결과·실측·미확인](CROSS_DEVICE_CARD_POLISH_0.18.4_REPORT.md).

# 0.18.3 Mobile UX & Final Identity 인계

기준 main `13ad8f72f3a399a9baf36c2bdd7e0a343a76c0fd`, 브랜치 `codex/v0.18.3-mobile-ux-final-identity`. 앱0.18.3·패키지명 syntax-atlas이며 게임/저장 정책은 변경하지 않는다. 현재 저장소는 grammardealer이고 공식 주소/manifest를 syntaxatlas로 준비했다. 실제 rename과 배포는 [승인 후 전환 순서](SYNTAXATLAS_ADDRESS_TRANSITION.md)를 따른다.

본문 탭은 이동/즉시회수, 형태 버튼은 형태 선택, ⋯는 세부 편집이다. 손패 페이지는 조합대 열 수와 독립적이며 hidden 카드의 CSS calc 문자열을 숫자로 사용하지 않는다. 보너스·룬은 세로에서 같은 행, 자원/HP는 몬스터 좌우다. 게임 명령과 상태 커밋은 기존 Controller만 수행한다. 준비 확대는 전투 몸체 정책과 분리되어 있다.

공통 진행은 저장/취소 왼쪽→확인/진행 오른쪽 DOM 순서다. `modal`의 선택적 actions footer는 본문만 스크롤하게 한다. 기믹 없는 보스의 공략은 null이고 공략 모델은 실제 committed 상태만 읽는다. 설치 이벤트/완료/standalone/fullscreen은 각각 구분한다. 원정 시작에서 fullscreen은 자동 호출하지 않는다. [실제 검증·남은 제한](MOBILE_UX_FINAL_IDENTITY_0.18.3_REPORT.md).

# 0.18.2 Portrait & Intuitive UI 인계

기준 main `81b8ba5982727fc685152a63977e808cb47ba7e1`. 앱/패키지만0.18.2. 원정·언어·채점·wordPolishPolicy·저장·Firestore 계약은 기존값 유지. `portraitLayout`은 가용 폭/높이로 세로 UI를 선택하며 키보드 표시 중에는 방향 분류를 유지한다. 강제 가로 dialog/lock은 제거하고 manifest.orientation은 any다.

`portraitBattle.css`/`portraitFlows.css`는 세로 전용이다. 조합대는 5/6열·기본3행(320×480은2행), 실제 단어 폭에 따른 시각 span과 내부 스크롤이다. 손패5/6장과 기존 물리 카드 ID/명령을 재사용한다. tap/editor/scroll/drag는 동일 입력 guard와 최종 pointerup 좌표로 구분한다. `bossGuideModel.js`는 실제 committed mechanic만 읽고 `bossGuide.js`가 준비/전투 공통창과 표시 갱신을 제공한다. preview는 과제 생성/RNG를 호출하지 않는다.

세로 Score Heat는 기존 지역 안내 행을 일시 사용하며 숫자/현재 효과만 표시한다. 평시 안내는 복원하고 별도 빈 행은 추가하지 않는다. 상점 미리보기는 기존 정책으로 계산한 실제 연마 후 카드이며 거래/저장 경로는 변경하지 않는다. [실제 결과·실기기 미확인](PORTRAIT_INTUITIVE_UI_0.18.2_REPORT.md).

# 0.18.1 Score Heat & Combat Polish 인계

기준 main `ddfd8e0460685b925c8bd18e43acd16bf3d46c25`. 앱0.18.1, 기존 원정/언어0.14.0. 새 NEW_RUN만 `wordPolishPolicy: word-polish.0.18.1`을 top-level과 contentManifest에 기록한다. 필드 없는 기존 원정은 +5/단계이며 로드 승격하지 않는다. 카드 표시와 정산은 `data/wordPolishPolicy.js`를 공유한다. 새 기록의 `scorePolicyVersion`과 #47 재생 영수증에도 정책을 보존한다. Firestore 순위·구조는 무변경이므로 정책 간 순위 비교 한계가 남는다.

`combatPolish0181.css`가 기존 카드 치수 위에서 자원/룬/버튼 정렬만 조절한다. 모바일 공격은 같은 DOM 버튼을 오른쪽 rail로 이동하며 viewport 복귀/cleanup을 처리한다. `scoreHeat0181.css`/scoreOverlay는 첫 카드 줄 위의 별도 표시이고 실제 after만 소비한다. 연마 성공 feedback은 전후 실물 카드와 영수증이 일치할 때만 잠깐 표시한다. [실제 검사·전후 측정·미확인](SCORE_HEAT_COMBAT_POLISH_0.18.1_REPORT.md).

# 0.18.0 Rune & Regional Identity 인계

기준 main `4f8af915fdd635ac80e928c0d2d3d6ebf75ef37b`, 앱만0.18.0. theme/regionalIdentity는 presentation region 및 실제 최종페이즈를 사용한다. runeArt는 원본22PNG를 ID로 읽고 구버전 이름·희귀도 불일치는 fallback한다. runeFX는 확정 이벤트/근거만 소비하며 자원 연출은 main의 성공한 전투 입장 뒤 resourceRuneCues로 제한한다. 게임·언어·저장·RNG·BGM/랭킹 정책 무변경. [실제 결과](RUNE_REGIONAL_IDENTITY_0.18.0_REPORT.md).

# 0.17.1 Battle UI Refinement 인계

기준 main `297865d0a67a8f63b629412ae387eee8debd3fed`(PR #46 병합), 브랜치 `codex/v0.17.1-battle-ui-refinement`. 앱/패키지만 0.17.1이다. PC·태블릿 카드 높이와 고정 행 예산은 `battleRefinement.css`가 담당하며 스마트폰 배치는 유지한다. 점수는 기존 overlay의 절대 앵커를 사용해 평상시 별도 행을 차지하지 않는다. 실제 폰트 측정을 PC까지 적용하고 드래그 복사본도 원본 치수를 고정한다. 룬 번호 버튼으로 순서 조작을 펼치고 이름 버튼으로 상세를 연다. 모바일 로비의 ‘앱으로 실행’은 기존 설치 이벤트/안내를 재사용한다. 엔진·데이터·저장·에셋·BGM·랭킹 정책 변경 없음. [실제 검사·전후 화면·실기기 한계](BATTLE_REFINEMENT_0.17.1_REPORT.md).

# 0.17.0 Immersive UI 인계

기준 main `c6119de5ea9b86ff10543f8fc671c9e77f41a68a`, 브랜치 `codex/v0.17.0-immersive-cross-device`. 앱만0.17.0이고 기존 게임/저장 정책과 Stage1–11 에셋·BGM을 보존한다. UI 경계는 기존 모듈 안에서 변경했고 실습/팝업/전투의 전용 CSS를 main 마지막에 적용한다. [실제 결과·전후 좌표·한계](IMMERSIVE_UI_0.17.0_REPORT.md).

# 0.16.1 Spark Firestore 인계

기준 main은 `40ab87d9bcd20bb6f9c7432ba29734768d8a0a75`(PR #43 병합), 작업 브랜치는 `codex/v0.16.1-firestore-hall-top50`이다. 사용자 후속 지시가 AWS안을 대체했다. 기존 AWS 미커밋 작업은 로컬 stash와 기존 검증 폴더에 보존했으며 이 브랜치에 포함하지 않는다. 원격 AWS 서비스/설정은 수정하지 않았다.

앱만0.16.1이다. 게임/원정/문법/저장·공용 ruleset·HP·에셋·오디오는 유지한다. Spark 익명 인증은 사용자가 활성화를 확인했다. Firestore는 별도 활성화 플래그가 기본 false이며 실제 Rules/Pages 배포는 하지 않았다.

종료 상태의 엄격한 개인 최고 개선만 새 전송 자격을 만든다. 예전 진행 중 후보·상태를 삭제하지 않지만 종료 근거 없는 기존 큐는 자동 전송하지 않는다. 전투 중 조회·제출·복귀 재시도는 금지한다. 공개 행에는 문장·runId·세이브를 넣지 않는다. [검사·남은 조건](FIRESTORE_HALL_0.16.1_REPORT.md), [안전한 연결 절차](HALL_FIRESTORE_SETUP.md).

# 0.16.0 몬스터·엔딩·명예의 전당 인계 (이전 기록)

기준은 PR #42 병합 main `f89d9503e9d4af96296173c2068908e4c7593ade`이며 작업 브랜치는 `codex/monster-ending-hall-of-fame`이다. 기존 모바일/PC 폴리싱을 유지한다. 원본 몬스터 PNG 89개와 최종 지역 입장·48/49/50 전투 배경을 별도 매핑한다. 실제 코어/공격 결과만 이미지 상태로 사용한다.

엔딩은 `FINAL50_CLEAR`의 완료 원정·프로필·복귀 포인터·후보를 기기에 저장한 뒤 표시한다. 저장 실패는 결과 화면과 경고로 남기고 자동 엔딩을 시작하지 않는다. 네트워크 실패는 엔딩/플레이를 막지 않는다. 새로고침은 저장된 소유 프로필의 완료 결과로 복귀하며 다시보기/건너뛰기는 표시만 처리한다. 제작자명은 사용자가 확정한 `YeomT`이다.

기존 기기 내 완주 Top20과 새 진행도 Top50은 별도 계약이다. 공용 규칙은 기존 `syntax-atlas.0.15.0`; 원정·언어 0.14.0과 playFeedbackPolicy를 승격하지 않는다. Firebase 연결값은 사용자가 추후 제공하기로 했으므로 현재 공용 서비스는 미연결이며 실제 원격 인증/전송 검증·배포는 하지 않았다. 48/49/50 BGM과 엔딩 이미지/BGM도 추후 제공 범위다. [검사·제한](MONSTER_ENDING_HALL_0.16_REPORT.md), [연결/운영](HALL_FIREBASE_SETUP.md).

# 반응형 전투 UI 폴리싱 인계

PR #40 병합 main `ca43cb371c17e12669163da3cd7699406ddc941b`에서 휴대기기의 가시 높이 예산·긴 단어 실측·터치 영역을 보완했다. 정상 패드12열/폰8열, 720px 미만 touch 창6열 예외와 24단어 접근을 사용한다. 높이만 변하면 열 수·페이지·게임 상태는 유지한다. PC 폴리싱·앱0.15.1·모든 게임 정책은 그대로다. [실측·AC24개·전후 화면·검사와 한계](RESPONSIVE_BATTLE_POLISH_REPORT.md).

# PC 전투 UI 폴리싱 인계

PR #39 병합 main `13f84736551bc33e2589d82f5b00e865dc9c49f1`을 기준으로 PC 표시만 정돈했다. `ui/pcBattlePolish.css`는 비휴대기기 1200×720 이상 전투에만 적용하며 공유 viewport 예산·카드/몬스터 치수·상태/저장 정책은 변경하지 않는다. [전후 화면·검사·한계](PC_BATTLE_POLISH_REPORT.md). 아래 0.15.1 기능은 그대로 유지한다.

# 0.15.1 R2 인계

작업 시작 최신 main은 `d7d86e1f3e508e9b4beb31ec6deafdf440a2a0d1`(PR #38), 브랜치는 `codex/v0.15.1-interface-cohesion`이다. 시작 작업 트리는 깨끗했고 이전 브랜치·원본 ZIP·기존 증거를 보존했다. [R2 구현 계약](../spec/v0.15.1/Syntax_Atlas_v0.15.1_Interface_Cohesion_Spec.md)과 [실제 검사·한계](INTERFACE_COHESION_0.15.1_REPORT.md)를 우선한다. R1의 통합 카드 창/내 덱 탭은 사용하지 않는다.

앱만 0.15.1이다. 아래 0.15.0의 원정/언어/저장/직조자/실습/카드 이동 정책은 유지한다. 일반 `내 덱` 진입과 관리 모드만 사전으로 대체했다. `openDeck('all')`의 역사적 호출은 사전으로 연결하며 실제 뽑기/버리기/사용 완료 묶음은 기존 데이터를 그대로 읽는다. 구 실습의 내부 `deck` 단계는 보이는 사전으로 진행해 저장 정책을 바꾸지 않는다.

`presentationRegion`은 상점의 장소만 정한다. 상품 대상 `shop.stageId`는 그대로이며 4/8지역 선택도 다음 지역 준비로 표시한다. `firstPreparation`의 owner/run/stage/encounter/revision 게이트는 UI 메모리만 사용한다. 확인할 때 기존 시작 명령 한 번을 보내고, 저장 허용·셔플·지급·보스 과제는 기존 Controller가 담당한다. 새로고침으로 준비 하위 화면이 사라지면 원래 입장 화면에서 다시 준비할 수 있다. 활성 전투 저장을 초기화하지 않는다.

아래는 과거 인계이며, 사전/내 덱 UI 설명이 충돌하면 위 R2를 따른다.

# 0.15.0 플레이 피드백 인계

작업 시작 main은 `baefec39ef9a725a060d41c3977febca4517a4eb`(v0.14.2), 브랜치는 `codex/v0.15.0-play-feedback`이다. [구현 계약](../spec/v0.15.0/Syntax_Atlas_v0.15.0_Play_Feedback_Spec.md)과 [실제 검사·남은 한계](PLAY_FEEDBACK_0.15.0_REPORT.md)를 우선한다. 이전 인계·원본 ZIP·실행 증거는 보존한다.

앱만 0.15.0이며 원정/언어/덱/경제의 기본 버전은 0.14.0이다. `NEW_RUN`이 `playFeedbackPolicy`를 run과 contentManifest에 함께 기록한다. 없는 구저장에는 추가하지 않는다. 새 직조자는 `FATE_FORESIGHT_THREADS`, 랭킹/새 공격은 `syntax-atlas.0.15.0`으로 구분한다. 구 예견·세 실과 기존 영수증은 원래 해석을 유지한다.

새 튜토리얼만 `guided.combat-first.v1`의 명시적 행동 순서를 사용한다. 기존 저장의 안내/gate는 유지하며 완료 프로필에 실습을 다시 강제하지 않는다. 교환/턴 넘기기의 `cardMovement`는 커밋된 명령 결과에만 붙는 일회성 표시 자료다. 표시를 위해 카드·RNG·골드·피해를 다시 커밋하지 않는다. 사전 모드와 내 덱 관리 모드를 구분한다. 아래는 과거 인계다.

# 0.14.2 문구·프로필 인계

PR #36을 포함한 main `2082aff8a5c24b290901f300f2c844ffdc402d00`에서 시작했다. 앱만 0.14.2, 내부 계약은 0.14.0이다. 표시 번역은 `ui/displayText.js`, 지역 요약은 `ui/targetGrammar.js`, 해석 틀은 `data/battleLearningGuide.js`에 있다. 기존 이름 보존은 로비와 startRun 양쪽에서 처리하며 저장 스키마를 바꾸지 않는다. [이번 실제 검사](COPY_CLARITY_0.14.2_REPORT.md). 아래 과거 기록은 보존한다.

# 0.14.1 UI 피드백 인계

기준 main `c19c8a78da6ee4a849a7123ecd200c0a608762d9`, 브랜치 `codex/v0.14.1-ui-feedback-polish`. 앱/패키지만 0.14.1이며 `contracts.js`와 모든 원정·언어·저장 정책은 변경하지 않았다. [이번 명세](../spec/v0.14.1/Syntax_Atlas_v0.14.1_UI_Feedback_Polish_Spec.md) · [실행 결과와 범위](UI_FEEDBACK_0.14.1_REPORT.md).

`targetGrammar`는 기존 정적 안내를 모으며, 휴대폰 자원도 retained 전투 정보 갱신에 포함한다. `cardFeedback`/presentation은 성공한 명령·확정 이벤트의 카드 ID만 표시한다. `imagePreparation`은 최대 두 장면의 URL 요청을 합치고 각 view가 cleanup을 소유한다. 준비 완료는 게임 명령이나 생존 상태를 바꾸지 않는다. 아래 과거 인계와 증거는 보존한다.

# 0.14.0 쉼표·분사구문 인계

기준 main은 `cc3b75da280aa93366fa75636c3c970d68621a2a`, 작업 브랜치는 `codex/v0.14.0-clause-comma`다. [유일한 본명세](../spec/v0.14.0/Syntax_Atlas_v0.14.0_Clause_Comma_Spec.md)와 [32개 인수 조건·실행 결과](CLAUSE_COMMA_0.14.0_REPORT.md)를 확인한다.

새 run/save/language/campaign은 0.14.0, ruleset은 `syntax-atlas.0.14.0`이다. 기존 generator 0.12.1과 grammar capability core 0.10.0을 그대로 상속한다. 구원정/공격/최고 기록은 승격하거나 재계산하지 않는다. 신규 도구는 WORD가 아니며 `combat.punctuation.comma`의 왼쪽 카드 ID를 제출 snapshot의 gapIndex로 고정한다. 47의 실 상태는 실제 공격 영수증으로 검증하고, 보상 제거/연마 뒤에도 당시 카드·룬 스냅샷을 보존한다. 구버전 47은 기존 예견이다.

두 분사구문 ×1.60과 쉼표 오류 ×0.90은 제안 초기값이다. 자연 원정 승률을 측정한 값이 아니다. 43~47 브라우저 검사는 지정 덱/지정 상태이며 자연 50전투·실기기 터치/청취와 구분한다. 아래 과거 인계는 보존한다.

# 0.13.1 링크 접속과 가시 영역 인계

기준 main은 `cf4d46f0f94cd2a7db3d887320f808530209b8e2`이다. 앱/패키지는 0.13.1이며 원정·언어·저장 계약은 0.12.1이다. 휴대기기에서 원정 첫 시작이나 상단 버튼의 실제 제스처로 전체화면을 요청한다. 주소창이 남으면 가시 영역의 높이에 맞춰 배치하고 아주 낮은 창에서는 전투를 세로로 스크롤할 수 있다. [명세](../spec/v0.13.1/Syntax_Atlas_v0.13.1_Immersive_Link_Responsive_Spec.md) · [AC01~32 및 실제 검사](IMMERSIVE_LINK_0.13.1_REPORT.md)

# 0.13.0 현재 인계

기준 main `aa28555b51a37daf9245a1d2e9b49f2eb5cedeae`(PR #30), 브랜치 `codex/v0.13.0-panorama-mobile`. [이번 구현 계약](../spec/v0.13.0/Syntax_Atlas_v0.13.0_Panorama_Mobile_Spec.md)과 [실제 검사·한계](PANORAMA_MOBILE_0.13.0_REPORT.md)를 확인한다. 앱/패키지만0.13.0이며 원정·언어·점수·저장은0.12.1 그대로다.

`deviceLayout`은 root client viewport와 실제 터치 입력으로 휴대폰을 구분한다. 좁은 PC를 휴대폰으로 판정하지 않는다. `mobile.css`/`mobileBoard.css`는 휴대폰 표시만 소유하며 1024폭 태블릿은 기존3열을 화면에 맞춘다. `panoramaPreview`는 BETWEEN_BATTLES만 담당한다. 실제 배경은2172×724(3:1)이므로 작은 가로 화면의 하단 정보는 내부 스크롤을 사용한다. 게임/서비스/데이터/에셋/워크플로는 변경하지 않았다. 아래 과거 기록은 보존한다.

# 0.12.2 현재 인계

기준 main `cc802001556f88ec210a5d237ccb6c9fc9a26dd4`, 브랜치 `codex/v0.12.2-device-stability`. [입력 안정화 명세](../spec/v0.12.2/Syntax_Atlas_0.12.2_Device_Stability_Spec.md)와 [이번 실제 검사/한계](DEVICE_STABILITY_0.12.2_REPORT.md)를 확인한다. 앱 표시만0.12.2, 원정·언어·저장·수치는0.12.1이다. inputGuard는 제스처/취소만 소유하고 RunController 정산은 바꾸지 않는다. 최종1918단위·빌드·관련 브라우저 PASS, 실기기 touch/청취/카톡 NOT RUN. 이전0.12.1 구현과 보고서는 아래에 보존한다.

# 0.12.1 현재 인계

기준 main `61f02494888e8358161d53aba13631f0af143f71`, 브랜치 `codex/v0.12.1-integrated-polish`. [본명세](../spec/v0.12.1/Syntax_Atlas_0.12.1_Polish_Spec.md)와 [실제 검사·대표 화면·제한](POLISH_0.12.1_REPORT.md)을 먼저 읽는다.

새0.12.1만 clone된 언어/공급 정책을 사용하며 기존 원정을 자동 승격하지 않는다. 이전0.12의28장/고정동사8장·50전투·저장·수치는 유지한다. 정상 제출 표시자료는 viewport에서 폐기하지 않고 재배치하며, BGM은 기존3초 지연 대신 source 종료 후1초 무음을 갖는다. 두 보스 몸체의2배 목표는 고정 무대 안전 한도로 제한된다. 최종단위1911·데이터3652·빌드·11브라우저 묶음 및 별도최종전11검사 PASS. 실기기청취/자연50/production완주는 NOT RUN. 아래는 이전 인계다.

# 0.12.0 현재 인계

기준 main `e0c68d83985605aa1ed950889e87da2df9c45aec`, 브랜치 `codex/v0.12.0-learning-score-overlay`. [패치 노트](../PATCH_NOTES_0.12.0_KO.md), [실제 검사·언어 검토·대표 화면](LEARNING_SCORE_0.12_REPORT.md), [유일한 본명세](../spec/v0.12/Syntax_Atlas_0.12.0_Patch_Spec.md)를 읽는다.

새 원정만 모드별28장/새 언어 정책을 사용한다. 기존0.11은 원래 registry·생성기·RNG·저장·상점을 유지한다. `languagePolicyVersion:0.12.0`과 기존 grammar capability base0.10을 분리했으므로 신규 버전을 만들 때 기존 버전 allowlist·후반 보스 receipt·최종 지역 허용을 함께 확인한다. 명령문은 실제카드 없이 암시된 you를 갖지만 시제 과제 근거는 만들지 않는다. 겸용 카드는 선택ID가 아닌 표면형·구조로 역할을 결정한다.

숫자 overlay는 확정 ScoreEvent.after의 표시 전용이다. 기존 score anchor 공간·몬스터 view·공격 FX를 보존한다. 초기회귀 실패와 수정내역은 보고서에 남겼으며 최종1845단위/3303데이터/빌드/9+10브라우저 묶음은 PASS다. 자연50완주·실기기 청취·production UI 완주는 NOT RUN. main 병합·Pages 변경·공개 배포는 수행하지 않는다. 아래는 이전 인계다.

# Game Feel · Audio Stability 후속 패치

기준 main `4ce13fb1ab5a8008639e04fd97891ff1dac150bd`, 브랜치 `codex/gamefeel-audio-stability`. [이번 실제 검사와 한계](GAMEFEEL_AUDIO_STABILITY_REPORT.md). 같은 전투의 상단 view 수명, 고정 점수·별도 공격 FX, 소리 패널과 지역 BGM 지연을 보완했다. 최신 제출의 `CLEARLY_AP_V1`만 clearly→형용사를 좁게 지원하고 과거 registry/receipt는 당시 판정을 유지한다. 게임 수치·에셋·저장 버전은 그대로다. 아래는 이전 인계다.

# 0.11.0 현재 인계

기준 main은 `cb1958f66dda4e4cd320c7b03e661d7a8cb41cf4`, 브랜치는 `codex/v0.11-final-trilogy`다. [실제 검사·V01~V20·남은 한계](TEST_REPORT_0.11.md)와 [명세](../spec/v0.11/Syntax_Atlas_0.11_FinalBoss_Spec.md)를 먼저 읽는다. 새 원정만 마지막 상점과48~50 최종 세 전투/`FINAL50_CLEAR`를 사용한다. 기존1~47 정책·구저장·현재 전투 UI는 유지한다.

Surface의 가능 과제와 지원은 영구 사본/실제 파서 witness로 고정하고, Deep은 Surface의 실제 룬 기여와 주절 시제에 따른 순차 해제를 사용한다. HP5000/6000/10000과 최대2회 봉인은 확정값, 회복400·해방×1.25·먼지4/5는 구현 초깃값이다. 실패하는 자동 정책에 맞춰 수치를 낮추지 않는다. Controller만 상태를 커밋한다.

최고 공격은 최근12기록과 독립된 실제 문장 snapshot이다. 완료 원장과 플레이어별 최고는 기존 IndexedDB 트랜잭션으로 보존하며 QA 결과는 별도 표식으로 랭킹에서 제외한다. 공용 어댑터는 연결 지점만 있고 운영 서버는 미연결이다. 자연50완주·사람 난이도·전용 아트·실기기 검증은 별도 미완료 범위다. 다음 개발도 그 시점 최신 main/현재 변경을 먼저 확인한다. 아래 인계는 역사적 기록이다.

# PreBoss UI 0.10.4 현재 인계

기준 main `056ee5e02f2658d939cdda9a61dcb884b74abb9b`, 브랜치 `codex/preboss-ui-polish`. [v2 명세](../spec/preboss-ui/Syntax_Atlas_PreBoss_UI_Patch_v2.md), [실제 검사/대표 3장](TEST_REPORT_PREBOSS_UI.md). 손패 본문 중앙·하단8px·대명사 진한 파랑·골드 표기, 풍경 중심 입장과 컴팩트 상점만 정돈했다. 필수 입장 카드 선택은 버튼에서 여는 선택창이며 상태/지급/방문은 기존 그대로다. 기존 전투 전 안내도 유지한다. 앱0.10.4, 원정/저장0.10.2 유지. 단위1723·빌드 PASS, 대표 UI 8개 고유 항목 확인. 전체 원정/전 기기 NOT RUN. 아래는 이전 기록이다.

# Quick UX 0.10.3 현재 인계

기준 main `ad59039d491b5e2c607380052d6c178b497ced39`, 브랜치 `codex/v0.10.3-quick-ux`. [명세](../spec/quick-ux/Syntax_Atlas_Quick_UX_Patch.md)와 [실제 검증](TEST_REPORT_QUICK_UX.md)을 우선한다. 손패만 1.25배 확대·페이지 유지, 조합대 중앙정렬/24장, 턴 넘기기, 빈자리만큼 우측 회수, 버리기 위치, 공격 오버레이 스타일 문맥, 상시 입장 정보를 정돈했다. 앱 0.10.3이고 원정/저장 정책은 0.10.2 그대로다. 단위1723·빌드·집중 UI를 확인했으며 자연 원정/전 기기 검사는 NOT RUN. 아래는 이전 기록으로 보존한다.

# 최종 전투 UI 현재 인계

기준main `0866906bfbe64bbf9ac8b665c9d3b9afb4184df9`(PR17 병합), 브랜치 `codex/final-battle-layout-polish`. [최신 UI 계약](../spec/final-battle-ui/BRIEF_KO.md)과 [이번 검증](TEST_REPORT_FINAL_BATTLE_UI.md)을 우선한다. PC/태블릿 중간3열, 12×2 고정 조합대, 한 줄 손패/페이지, 좌측 지역 안내다. 이전 좁은창 상단패널 배치는 대체했다. production 변경은UI5파일뿐이며 0.10.2의24장/기존저장/수치를 유지한다. 1,160px 미만은 가로 스크롤 제약이 남는다. 최신main과 사용자 변경을 확인한 후 개발하며 아래 기록은 보존한다.

# 0.10.2 UI Recovery 현재 인계

기준main `8df20b9a40ba5d12c1d10d9f63b35db5f9714347`(0.10.1 병합 완료), 브랜치 `codex/v0.10.2-ui-recovery-24-cards`. [r2 계약](../spec/ui-recovery-r2/Syntax_Atlas_UI_Recovery_Brief.md)과 [실제 보고서](TEST_REPORT_UI_RECOVERY.md)를 먼저 읽는다. UI 복원과24장 정책은 별도 커밋이다. 새0.10.2만24장이고 과거원정은16장을 유지한다. 게임규칙/HP/룬수치/획득/47전투는0.10.1과 동일하다. 단위1718·데이터3112·빌드·대표Chromium·production실습을 확인했다. 작은844×390 최대배치는FAIL이며 실기기/교차브라우저재실행/자연47완주는NOT RUN이다. 후속 개발은 그 시점main을 확인하고 이번 브랜치/사용자변경을 보존한다. 이하 이전 인계는 역사적 기록이다.

# 0.10.1 현재 인계

기준 main f09d4537, 브랜치 codex/v0.10.1-runes-responsive-gamefeel에서 기존 미커밋 구현을 보존해 UI Followup을 이어갔다. 계약 spec/v0.10.1/ 및 ui-followup/. [실제 보고서](TEST_REPORT_0.10.1.md)와 [후속84조건](ACCEPTANCE_0.10.1_UI_FOLLOWUP.md)를 먼저 읽는다. 신규룬은 versioned lookup, boss receipt는 실제 registry.version을 사용한다. 구버전 정책을 최신 수치로 덮지 않는다.

현재 대표3가로화면은 조작 가능, stress2크기 최대16장 겹침은 알려진FAIL이다. 실기기/자연47완주는NOT RUN이며 Draft로 인계한다. 미세디자인은 사용자피드백 후 조정한다. 원본로그/영상은 .local-validation/에 보존하고 공개선별본만 docs/validation/v0.10.1/에 기록했다. main/Pages/공개배포는수행하지않았다.

# 0.10 현재 인계

기준 main은 `db73c606784e1ba50e664224b404ccede7447591`, 브랜치는 `codex/v0.10-star-corridor-foresight`다. 시작 clean과 이전 브랜치 보존을 확인했다. `spec/v0.10/`이 계약이며 [실제 보고서](TEST_REPORT_0.10.md), [110조건](ACCEPTANCE_0.10.md), [언어 검토](LANGUAGE_REVIEW_0.10.md), [진행 기록](IMPLEMENTATION_PROGRESS_0.10.md)를 먼저 읽는다.

새0.10만47전투/STAGE10_END다. Stage10 입장에서 회랑 콤보와 can 후보를 열고 상점5를 생성한다. 공짜 영구 카드나 보스 재료는 없다. 일반 빙정 공급은 손패가 아닌 영구 활성 덱의 부족량 기준이며 제출과 전투 종료에 정리한다. 예견·저항은 순수 결과, RunController만 상태를 커밋한다.

확정 HP와 검증 초깃값(새5배율·지역1.25·S7~10 일반 저항)을 구분한다. 기존9지역 보스·룬·28장 생성기와 구버전 저장을 유지한다. 과거 저장을 새 버전으로 강제 업그레이드하지 않는다. 새 문법의 정답과 팩 해금은 별개이며 같은 근거의 배율만 대체한다.

자연 보상47전투/직조자 준비·학습 경로는 미확보이고 지정 상태 UI와 다르다. 최소3개 Controller seed와 production 새원정의 정상 패배를 보고서에 남겼다. 숫자를 조정해 QA 정책을 성공시키지 않았다. 원본 로그와 영상은 로컬 `.local-validation/v010/`, 선별 공개 증거는 `docs/validation/v0.10/`에 있다. 다음 개발도 그 시점 최신 main에서 별도 브랜치로 시작한다. 이하 역사적 인계는 보존한다.

# 0.9 현재 인계

기준은 작업 시작에 fetch한 origin/main `0915161fecd6466c7b95f9f1195f661ef086a9d3`(0.8.1 병합), 시작 checkout clean이다. 브랜치 `codex/v0.9-dream-library`. 계약은 `spec/Syntax_Atlas_0.9_Stage9_Spec.md`와 동반 확정 밸런스/UI 명세다. [실제 검증](TEST_REPORT_0.9.md), [90개 인수 조건](ACCEPTANCE_0.9.md), [언어 검토](LANGUAGE_REVIEW_0.9.md)를 먼저 읽는다.

새 원정은42전투/STAGE9_END, generator는081을 재사용한다. 새0.9 언어·수치·룬·보상 정책과 기존 저장을 분리한다. libraryPolicy의 CONFIRMED와 INITIAL을 섞거나 난이도 조사를 이유로 확정HP/확률을 낮추지 않는다. 도서관장은 새 보호막이나 HP1 잠금이 없고 HP0 승리가 회복·마지막턴 패배보다 우선한다.

파서는 nominalStructures를 만들고 libraryTargetEvidence를 지역/보스/도감이 공유한다. 정상what 주어의 바깥 일치 오류를 내부절 오류로 섞지 않는다. turnEnd receipt는 SUBMIT/PREPARE에서 한 번 커밋하며 FINISH_PRESENTATION이나 VFX에서 다시 회복하지 않는다. 공격 actualHpLoss와 turn-end 최종HP를 구분한다.

Stage9 입장에는 보상 후보팩만 해금한다. 일반 빙정은 영구 소유가 아니며 보스지원은0이다. 새상점·자동영구지급·구제추첨을 만들면 안 된다. 구버전 원정을42전투로 자동 업그레이드하지 않는다.

현재 단위/데이터/빌드/집중UI/지정 production의 근거는 있으나 자연42전투·Stage9 자연 보상 준비는 미확보다. 이 때문에 PR은 Draft다. 자동 정책의 정상 패배를 게임 엔진 오류나 사람 승률로 해석하지 않는다. Stage9 원화/BGM은 미제공 fallback이다. 다음 작업은 해당 시점 최신main 기반 별도 브랜치에서 이 미검증을 이어간다. 이하 과거 인계는 보존한다.

# 0.8.1 현재 인계

기준 main은 `587fa1b681c5fcd0ac8090111e7e9850dac95f08`(0.8 병합)이며 시작 checkout clean을 확인했다. 브랜치는 `codex/v0.8.1-grammar-help-ui-polish`. 계약은 `spec/Syntax_Atlas_0.8.1_Patch_Spec.md`다. 현재0.8.1은 새37전투를 유지하는 문법/UI 패치이며 [실제 검증](TEST_REPORT_0.8.1.md), [인수 조건](ACCEPTANCE_0.8.1.md), [문법 감사](GRAMMAR_REVIEW_0.8.1.md)가 최신 기준이다.

새 run/save/generator는0.8.1, 언어·문법·밸런스는0.8계약을 재사용한다. 분석에는 grammarPatchVersion을 추가한다. help는 한 물리 카드에 검수된 명사 용법만 연결하며 품사 모드나 점수 최대화 해석은 없다. 이전 원정 생성기를 다시 실행하지 않고 보유 카드·공개 상품·RNG·완료 경계를 보존한다.

이미 정산한0.8 인장/잿불룡 영수증만 역사적 parser로 검증한다. 새 제출에 historicalReceipt를 전달하면 안 된다. 신규0.8.1 영수증은 patch marker가 필수다. 상태 커밋은 RunController만 담당하며 학습 안내는 고정 데이터다. 다음 작업은 AGENTS에 따라 최신main에서 별도 브랜치로 시작한다. 아래는 과거 인계 기록이다.

# 0.8 현재 인계

시작 main은 `ca1675dbb9e546bf2b9442dba8cfc1077c7e12dd`이며 0.7 PR #11의 병합을 실제 코드로 확인했다. 시작 checkout은 clean이었다. 작업 브랜치는 `codex/v0.8-ancient-waterways-relative-seal`이다. 계약은 `spec/SyntaxAtlas_0.8_Codex_Spec.md`; 부속 JSON은 `tests/fixtures/v08/`의 기대값이다.

새 원정만 Stage 8까지 37전투다. Stage 7 보스/보상 뒤 관계절 원정 팩과 정규 단어 풀을 열고, 소개 → 선택 → Shop 4 → 첫 전투를 진행한다. 선택은 선택하지 않을 자유를 포함한다. 8-3 도시 빙정의 출처와 수명은 설원/먼지와 분리하며 영구 덱에 넣지 않는다.

`waterwaysLanguage`는 frozen 0.7 view에서 별도 언어를 만든다. parser의 실제 finite relative/WH 분석과 `skyEvidence`의 relativeClauses/questionClauses를 점수·보스·도감이 소비한다. 주절 오류와 관계절 자체 오류, 문법 정답과 콤보 해금을 구분한다. 보스는 같은 실제 제출의 별개 SUBJECT/OBJECT 근거만 인정하며 공격 간 누적을 만들면 안 된다. unlocking receipt는 최근 history와 별도로 보존한다. RunController만 상태를 커밋한다.

보존 기준과 실제 검증은 [TEST_REPORT_0.8](TEST_REPORT_0.8.md), [ACCEPTANCE_0.8](ACCEPTANCE_0.8.md), [언어·교육](RELATIVE_WH_GRAMMAR_REVIEW_0.8.md), [공급·저장](WATERWAYS_SUPPLY_SAVE_REVIEW_0.8.md), [인장](DUAL_RELATIVE_SEAL_REVIEW_0.8.md), [UI](UI_THEME_REVIEW_0.8.md)를 따른다. 수치·이름은 명세의 초깃값이다. 자연 학습 코스와 일반 완주, 지정 상태와 산술을 각각 확인한다.

이후 작업도 그 시점 최신 main에서 별도 브랜치로 시작하고 미커밋 변경을 보존한다. 현재 작업은 개발 브랜치 push/PR까지만 허용하며 main 변경·배포는 별도 승인이다. 이하 과거 인계는 당시 기록으로 보존한다.

# 0.7 현재 인계

기준 main: e2a878640dc88bce12e62ad6041a59867e09ef92. 작업 브랜치: codex/v0.7-ember-cave-participles-dust. 기존 0.6.1 기반 위에 7지역/32전투를 추가했습니다. 이 브랜치의 원격 등록은 main 병합이나 공개 배포와 별개입니다.

핵심 경계: `emberLanguage`는 frozen 0.6.1을 복제하며 기존 카드/형태 ID를 유지합니다. `emberEvidence`가 실제 구조의 formUses/sourceFrame을 기록하고, 점수/해금/보스는 그 증거를 소비합니다. `emberDust`와 `temporaryCards`는 먼지와 기존 빙정의 수명·저장 경계를 분리합니다. 상태 커밋은 기존 RunController만 수행합니다.

먼지는 OBSTACLE이므로 일반 카드처럼 보이더라도 WORD 문법·점수·탐색으로 보내면 안 됩니다. 보급/재활용 ALL과 교환에서는 포함합니다. 보스 비늘은 진행/완료/동명사 정상 사용도 허용하며, 실제 ING/PP 사용 근거를 철자나 새 콤보 해금으로 대체하면 안 됩니다.

검증: [TEST_REPORT_0.7](TEST_REPORT_0.7.md), [ACCEPTANCE_0.7](ACCEPTANCE_0.7.md), [동사 검토](VERB_COMPLEMENT_PASSIVE_AUDIT_0.7.md), [먼지 수명](DUST_LIFECYCLE_REVIEW_0.7.md). 학습 경로·합성 산술·지정 상태·실제 Controller 원정·production UI 완주는 서로 다른 증거입니다. 부속 기대 JSON의 NOT_RUN을 실행 PASS로 복사하지 않습니다.

이하 내용은 이전 버전 기록이며 과거 결과를 이번 실행 결과로 해석하지 않습니다.

## 0.6.1 개발 인계

기준은 작업 시작에 fetch한 `origin/main`의 `79ab84ebe3a3240a558aecbd2898efdd8e179029`(0.6 병합)이며 시작 checkout은 clean이었다. `codex/v0.6.1-grammar-operations-polish`에서 작업한다. 전체 계약은 `spec/0.6.1_GRAMMAR_OPERATIONS_POLISH.md`다. 첨부 JSON은 기대값으로만 보존하며 실제 실행 결과는 별도 기록한다.

새 원정만 `grammarPolishLanguage`, `POLISH_VERSIONS`, 운영 7종과 새 운석 view를 사용한다. 기존 0.6 registry/runes/실제 원정/상점/보상/RNG baseline은 변경 전에 따로 포착했다. 기존 golden을 새 엔진으로 재생성하지 않는다. 시작28장·HP·전투자원·27전투·보스·실습은 유지한다.

운영 명세의 공유 중심은 `data/operationSpec.js`, 물리 이동은 `game/operationResolution.js`, 영수증 검증은 `game/operationHistory.js`다. 같은 source 재사용을 허용해도 같은 command/effect 중복을 허용하지 않는다. Stage4 pending 선택은 저장 가능한 준비 상태이며 카드 지급 완료 뒤에만 상점을 생성한다. 임시 빙정 탐색은 WORD가 아니며 사용 완료 영역에서도 종료 때 제거된다.

[실행 보고서](TEST_REPORT_0.6.1.md), [인수 조건](ACCEPTANCE_0.6.1.md), [문법 검토](GRAMMAR_RECOVERY_REVIEW_0.6.1.md), [운영 수명](OPERATION_LIFECYCLE_REVIEW_0.6.1.md), [UI 검토](UI_THEME_REVIEW_0.6.1.md)를 함께 확인한다. 미실행 학습 코스를 일반 완주로 대체하지 않는다. 다음 작업도 최신 main에서 별도 브랜치를 만들고 미커밋 변경을 보존한다. main 병합·공개 배포는 별도 승인 범위다.

아래는 이전 인계 기록이다.

## 0.6 개발 인계

기준은 작업 시작 때 fetch한 `origin/main`의 `94aedf6610ddceacafca832e7554def5a4bc6a65`(0.5.1 병합)이며 시작 checkout은 clean이었다. 작업 브랜치는 `codex/v0.6-mirror-snowfield-frost-cards`다. 첨부 ZIP/외부 MD의 같은 명세를 `spec/0.6_MIRROR_SNOWFIELD.md`에 보존했다. JSON 기대값과 이번 실제 실행 결과는 별개다.

새 문법/형태 view는 snowLanguage, 임시 WORD의 공급·영역·수명은 frostCards, 마지막 보스의 순수 상태 제안은 frostCrystalLock이 담당한다. RunController만 카드·HP·결정·보상·완료를 커밋한다. Stage6 입장에는 영구 단어를 지급하지 않으며 2룬/3카드의 세 번째 상점을 거친다. STAGE5_CLEAR는 새 원정에 비교/정도 점수 자격, STAGE6_CLEAR는 일반 새 단어 보상과 최고 지역6을 해금한다.

`TEST_REPORT_0.6.md`, `ACCEPTANCE_0.6.md`, 형태·빙정 수명·보스 검토 문서를 먼저 확인한다. 기존 저장은 자동 업그레이드하지 않는다. 원본 0.5.1 소스로 별도 생성한 registry/덱/보상/상점/공격 golden은 현재 소스로 다시 만들지 않는다. QA의 과거 버전 Controller helper는 버전 필드 전체를 고정한다.

main 병합·공개 배포는 별도 승인 범위다. 다음 작업도 최신 main에서 독립 브랜치를 만들고 미커밋 작업을 보존한다.

아래는 이전 인계 기록이다.

## 0.5.1 Core Polish 인계

작업 시작 최신 origin/main `2c03b2492b21f2bca27f10718e35bc4e291861bb`에 0.5 PR #7이 병합되어 있었고 미커밋 변경은 없었다. `codex/v0.5.1-core-polish`에서 작업한다. 외부 MD와 ZIP 내부 명세는 SHA256이 같았으며 `spec/0.5.1_CORE_POLISH.md`가 구현 근거다. JSON/부속 자체검사는 기대값으로만 취급한다.

새 콘텐츠는 없다. 22전투·0.5 언어/점수/룬/운영/봉인 정책을 명시적으로 재사용한다. 새0.5.1만 하늘섬520/570/620/680/760, 사막620/670/720/780/960이며 구버전 HP와 당시 정책은 유지한다. 기존 .5.0 golden은 변경 전 별도 캡처이며 다시 생성해 테스트를 맞추지 않는다.

핵심/장식 연출과 OS reduce를 분리했다. 튜토리얼 스킵은 정상 parked 덱/RNG로 일반1-1을 시작하며 무보상이다. 완료/스킵 플래그는 분리하고 GUIDED_VERSION은 그대로다. 도감17항목·대명사 UI 그룹화는 표시 계층에 한한다. 상세 책임은 ARCHITECTURE의 0.5.1 절을 따른다.

최신 결과와 남은 검수는 [TEST_REPORT_0.5.1](TEST_REPORT_0.5.1.md), [ACCEPTANCE_0.5.1](ACCEPTANCE_0.5.1.md), [교육 UI](EDUCATION_UI_REVIEW_0.5.1.md), [핵심 피드백](CORE_FEEL_REVIEW_0.5.1.md)에 분리한다. 다음 작업도 당시 최신 main을 fetch하고 미커밋 내용을 먼저 보존한다. 아래는 각 과거 릴리스 당시 인계다.

## 0.5 소원의 사막 인계

작업 시작 최신 origin/main은 6d2907eddefafb1a909c6c803259ba26b408f104(0.4 PR #6 병합)이고 미커밋 변경이 없었다. codex/v0.5-wish-desert-nonfinite-seal에서 확장했다. spec/0.5_WISH_DESERT.md가 이번 변경 근거이며 첨부 JSON은 기대값이다. 실제 결과는 TEST_REPORT_0.5.md와 ACCEPTANCE_0.5.md를 따른다.

새0.5 원정만 22전투다. 하늘섬 보스 승리 → STAGE4_CLEAR/세팩 해금 → 보상 → 사막 예고 → 부족한 to/want/enjoy 계열 최대3장 → 5전투 → STAGE5_END로 연결한다. 상점은 항구/하늘섬의 두 곳만 유지한다. 기본28장/자원/초원·항구·협곡·하늘섬HP/기존룬/실습40·126은 유지한다.

하나의 기존 ING Form을 쓰고 역할은 제출 전체 구조에서 판정한다. 기본5형식×2.5, 정상to/동명사각×1.4, 사막대상×1.25와 HP520/560/600/640/840은 명세의 구현 초깃값이다. 기존1~4형식/시간/연결/룬 배수는 바뀌지 않는다.

스핑크스는 실제 첫패/다음턴 드로우 뒤 HAND WORD 한 사본을 encounter stream으로 한 번 봉인한다. Controller 배치만 차단하고 체크·교환·보급·탐색은 허용한다. 교환된 같은 사본의 당턴 재획득에도 봉인은 유지한다. load/effect/Undo는 추첨하지 않는다. TURN_HAND_SEAL의 물리ID·turnKey·작은history를 원정과 함께 보존한다.

0.4 이하 저장은 원래 언어/수치/후보/RNG/종료 경계다. 생성기는 검증된0.4 규칙을 그대로 쓴다. v05-legacy-040-golden.json은 변경 전 실제0.4 독립 캡처로 다시 생성해 맞추지 않는다. 아래 내용은 각 버전의 당시 기록이다.

## 0.4 Syntax Atlas 인계

작업 시작 최신 origin/main `db9f6ca508329b2306ef7a5a6916bb5ea404c418`에 0.3 PR #5가 병합되어 있었고 checkout은 깨끗했다. 별도 `codex/v0.4-sky-islands-operations`에서 구현했다. `spec/0.4_SKY_ISLANDS.md`, `IMPLEMENTATION_PLAN_0.4.md`, `TEST_REPORT_0.4.md`, 교육·운영 검토표가 최신 기준이다. 과거 ZIP으로 소스를 대체하지 않았다.

새 0.4만 초원3+항구4+협곡5+하늘섬5=17전투다. 협곡 완료 보상 → 하늘섬 예고 → 없는 재료 최대4장 → 상점2 → 5전투 → STAGE4_END. 전체 스토리 완료가 아니다. 상점1은 1룬/2카드, 상점2는 2룬/3카드다. 운영은 손패에서 사용 후 EXHAUSTED에 남고 다음 전투 복귀한다. 연마는 불가하고 제거는 가능하다.

문법은 실제 구·절과 동사구 증거를 만든다. 연결 ×1.6 / 구 연결 +10 / 하늘섬 ×1.25는 명세 초깃값이다. 문지기 50% 보호막은 실제 접속사 절 연결 첫 공격부터 영구 해제하며 고점 원킬을 막지 않는다. 새 덱은28장 WORD, have 고정 슬롯과 be/have/you/I 고급을 반영한다. 실습40/126·기존 HP/자원/룬은 유지한다.

기존 0.1~0.3 원정은 원래 버전 view·카드·수치·상품·공개 보상·RNG·종료 경계를 사용한다. DB/저장소/base URL은 이름 변경과 무관하게 유지했다. `v04-legacy-030-golden.json`은 변경 전 독립 캡처이며 다시 생성해서 맞추면 안 된다. 아래 문단들은 해당 버전 당시 계약이다. main 병합·공개 배포는 별도 승인 사항이다.

## 0.3 시간의 협곡 인계

작업 시작 origin/main은 d6535b6c8c74132a34e7eb56f778ef0eedcd3b24이며 0.2.2 PR #4 병합과 깨끗한 checkout을 확인했다. 브랜치 codex/v0.3-time-canyon에서 구현한다. spec/0.3_TIME_CANYON.md, PATCH_NOTES_0.3_KO, TEST_REPORT_0.3, VERB_MORPHOLOGY_AUDIT_0.3, NOUN_COUNTABILITY_AUDIT_0.3, EDUCATION_REVIEW_0.3을 먼저 읽는다. 첨부 JSON은 기대값이며 통과 기록은 별도다.

새 0.3 원정은 초원3 + 항구4 + 협곡5 = 12전투다. Stage2 승리 사건에서 시간 4계열을 해금하고, 보상 뒤 협곡 예고 → 없는 be/have/will 0~3장 지급 → 첫 전투로 이어진다. 협곡에는 상점이 없다. 골렘은 과거/현재/미래 240씩 순서대로 처리하며 한 공격은 한 부위뿐이다. 마지막 부위 처치 후 4번째 룬 슬롯과 STAGE3_END가 열린다. 전체 스토리 완료는 아니다.

언어/점수/룬은 원정 버전으로 고른다. 기존 원정은 0.1/0.2의 언어·수치·덱·상점·보상·RNG·완료 경계를 유지한다. 새 실습은 40/126, 기존 저장 실습은 30/87이며 완료 정책은 0.2.1 그대로다. IndexedDB 이름과 3슬롯은 유지한다. 아래 문단들은 각 버전 당시 계약이다.

## 0.2.2 인계

기준은 작업 시작 시 최신 origin/main 50b4311이며 0.2.1 PR #3 병합을 확인했다. 새 브랜치는 codex/v0.2.2-grammar-learning-integrity. PATCH_PLAN_0.2.2 / PATCH_NOTES_0.2.2_KO / VERB_FRAME_AUDIT_0.2.2 / EDUCATION_REVIEW_0.2.2 / TEST_REPORT_0.2.2를 먼저 읽는다.

새 원정만 INVALID_CORE를 제출 거래로 정산한다. accepted는 영어 정답 여부가 아니라 거래 확정이다. 기술 오류는 무소모다. comboEligibility는 원정의 해금 합집합을 고정하고 실제 scoreableHitIds를 기록한다. registryForVersion의 0.2.1 view를 보존하며 초기 생성 Frame 후보는 이 view를 사용한다. 0.2.1 실습 완료 버전은 그대로 유지한다.

learningRecords와 grammarGuideData가 번역 없는 교육 기록을 담당한다. 과거 의미 모듈은 호환/레거시 순수 검사에 남아 있지만 새 기록 생성과 학생 도감은 호출하지 않는다. 이전 기록의 원데이터를 보존한 educationalReview만 추가한다. DOM 사전 별칭은 하나의 단어 데이터/보기로 연결한다. production의 sandbox/debug 진입은 닫고 개발 모드에 남긴다.

아래 0.2/0.2.1 문단은 당시 계약 설명이다. 새 정책과 실제 결과는 위 문서를 우선한다.

## 0.2.1 후속 인계 (현재 작업본)

이번 기준은 fetch한 origin/main 78999463640d834a6468a37eb2dd71831e721e84이며 codex/v0.2.1-guided-tutorial-feel에서 개발한다. 아래 0.2 설명은 이전 버전 기록이다. 최신 동작과 실행 증거는 PATCH_NOTES_0.2.1_KO.md / TEST_REPORT_0.2.1.md를 따른다. 새 원정 초원 HP는 77/132/242, 항구는 220/300/380/640이다. 새 실습 완료 플래그가 없는 프로필은 Stage 1-1에서 고정 물리 카드 실습을 진행한다. 구버전 guideSeen은 완료로 간주하지 않는다. 0.1.0/0.1.1/0.2.0 저장에는 이 실습과 HP 변경을 소급하지 않는다.

# 센텐스 발라트로 0.2 — Codex 프로젝트 인계

현재 개발 기준은 작업 시작 시 fetch한 `YEOMT/grammardealer` 최신 `origin/main`이다. 0.2 작업은 `2fdafeba8c93435844eef2d7aec0f3e25509bde9`에서 분기한 `codex/v0.2-stage2-svoo-shop`에서 시작했다. 이 main에는 기존 v0.1.1 소스 이관과 최대 카드 수 UI 수정이 이미 포함되어 있다. 과거 Work ZIP이나 배포 번들로 소스를 대체하지 않는다. 다음 작업도 당시 최신 main과 미커밋 변경을 먼저 확인한다.

## 현재 범위와 확인할 자료

브라우저에서 동작하는 Vanilla JavaScript ES Modules + Vite 학습 카드 게임이다. 문법 엔진·점수·룬·전투·연출을 분리하며 `RunController`만 실제 원정 상태를 커밋한다. 외부 AI, 서버, 계정·랭킹 시스템은 없다.

새 0.2 원정은 여행자·난이도 1, 시작의 초원 3전투와 전달의 항구 4전투를 제공한다. 초원 HP `91/156/286`은 그대로이며 항구 HP는 명세 초깃값 `220/300/380/640`이다. 첫 상점은 항구 입장에 한 번이다. 항구 보스 보상 후 `CONTENT_COMPLETE / STAGE2_END`로 끝나며 전체 스토리 클리어와 구분한다.

| 자료 | 현재 용도 |
| --- | --- |
| `AGENTS.md` | 모든 개발의 작업·보존·검증 규칙 |
| `README.md`, `README_KO.md` | 실행과 학생 플레이 순서 |
| `spec/SentenceBalatro_0.2_Codex_Implementation_Prompt.md` | 이번 신규 범위·보존 요구·P01~P30 |
| `docs/IMPLEMENTATION_PLAN_0.2.md` | 출발 기준과 변경·보존 계획 |
| `docs/ARCHITECTURE.md`, `docs/LANGUAGE_SCOPE.md` | 현재 코드 책임·지원 언어 |
| `docs/PATCH_NOTES_0.2_KO.md`, `docs/TEST_REPORT_0.2.md` | 새 기능·실제 실행 결과·미검증 범위 |
| `docs/KNOWN_ISSUES.md`, `docs/DECISIONS.md` | 한계와 구현 판단 |
| 기존 0.1/0.1.1 명세·history·baseline 보고서 | 당시 근거와 실행 증거; 이번 결과로 재사용하지 않음 |

0.1 설계 수치나 당시의 “Stage 1만 구현”을 현재 코드에 되돌려 적용하지 않는다. 문서보다 실제 코드·테스트와 새 명세를 함께 대조한다.

## 반드시 보존할 정상 동작

- 시작 덱은 28장: N6/P4/V8/Adj3/Adv2/Det3/Prep2. be 2장, 서로 다른 SV 동사 최소 2종, 실제 첫 손패 접근성을 유지한다. 이후 보상·입장·구매로 덱이 커질 수 있다.
- 기본 첫패 6, 손패 한도 10, 이후 드로우 3, 교환 4회, 행동 6턴, 조합대 16장. 운영 룬은 전투 시작 때 스냅샷으로 적용하며 재배열로 재지급하지 않는다.
- 카드 본체 클릭·드래그·삽입·회수·맞교환·형태 선택·Undo, 별도 체크 후 다중 버리기를 유지한다. be는 원형으로 놓고 사용자가 am/is/are를 고른다.
- 카드 점수는 기본 10 + 연마 단계 ×5, 연마 상한 +3이다. 기존 열 룬의 효과·수치·슬롯 순서·3레벨 상한은 바꾸지 않는다.
- 제출 전 정답·예상 점수·IO/DO·문장별 보스 충족 여부를 계산해 보여주지 않는다. 공개된 일반 문법 예시와 보스 규칙은 별개다.
- 혼합 세 칸 보상, 전역 2의 첫 룬 예외, 선택 취소, 카드/룬/서비스 중복 필터를 유지한다. skip은 카드 칸이 있으면 +3, 없으면 +2이며 팝업당 한 번이다.
- 기본 승리 재화는 일반 2·지역 보스 6, 남은 행동 턴 ×1을 한 번 정산한다. 마지막 행동으로 처치해도 승리가 우선이다.
- 첫 전투 가이드의 성공 행동 기록, 별도 연습 Controller, 개인 도감·설정·기록을 유지한다. 항구에서는 긴 조작 가이드를 반복하지 않는다.
- 최신 main의 최대 카드 수 배치와 글자 크기, 룬 패널/손패 스크롤, 느린 채점·룬 색 이동을 유지한다. 카드170ms·문법550ms·룬 flight220ms+read520ms와 watchdog의 읽기 시간 정책은 그대로다.

## 새 문법과 공격 흐름

현재형 SVOO는 give/show/make/send의 명시된 runtime Sense binding에서만 인식한다. IO와 DO는 여러 카드로 된 NP이며 실제 카드 ID를 중복 사용하지 않는다. give/show/send의 to, make의 for 대응 표현은 3형식이다. like/read 등 다른 동사를 cap.svoo 활성화만으로 함께 확장하지 않는다. 5형식·부정사·관계절·과거 등은 여전히 미지원이다.

`SentenceSnapshot → Grammar → Scoring → Rune → Stage/Boss → Controller 커밋 → Presentation` 순서다. `VALID`/`VALID_WITH_ISSUES`만 공격한다. 무효·미지원·엔진 오류는 자원·카드·RNG를 보존한다. Grammar는 룬·재화·적·한글 번역을 읽지 않는다.

4형식 기본 배율은 ×2, 항구 주절 4형식 지역 배율은 ×1.25이다. 토파즈 Lv1/2/3는 ×1.5/×2/×2.5이며 인정된 주절 SVOO에 공격당 한 번 적용한다. 각 배수는 유리수로 계산하고 단계마다 내림한다. SVO+to/for에는 토파즈나 항구 지역 보너스가 붙지 않는다.

항구 보스 장막은 활성 중 비SVOO 피해를 ×1/4로 줄인다. 작은 정확성 오류가 있어도 SVOO 뼈대가 인정되면 그 공격부터 해제된다. 해제는 추가 점수·재화를 주지 않고, 이후 모든 유효 문형이 정상 피해를 준다. 매우 큰 비SVOO도 돌파 가능하다. Stage 엔진이 장막 before/after와 이벤트를 반환하고 Controller가 한 번 커밋한다. UI는 해제 이벤트에서 장막, 타격에서 HP를 표시한다. 합성 면역 fixture를 실전 보스로 사용하지 않는다.

## 지역·상점·보상

새 원정의 전환은 다음과 같다.

`초원 보스 정산 → STAGE1_CLEAR milestone/해금 → 보스 보상 → STAGE_CLEAR → NEXT_STAGE → 항구 STAGE_INTRO → ENTER_STAGE → 입장 지급/고정 상품 → SHOP → LEAVE_SHOP → 항구 첫 전투`

Stage 1 milestone은 최종 콘텐츠 완료에 의존하지 않으며 보스 보상 생성 전에 `runOwnUnlocks`를 반영한다. 토파즈 해금은 후보 자격이며 무료 장착이 아니다. 기본 열 룬은 항상 허용하고 토파즈는 원정 시작 기준 또는 그 원정의 실제 해금이 필요하다. 다른 슬롯의 새 해금이 진행 중인 원정 후보를 소급 변경하지 않는다.

지역 전환에서 이전 `combat`을 닫는다. 입장·상점에서는 `combat=null` 상태로 소유 덱만 바꾸고, 상점 종료 후 처음 셔플한다. 전투 안에서는 모든 활성 카드가 DRAW/HAND/SENTENCE/DISCARD 중 정확히 한 곳에 있어야 한다.

`grantStage2Entry`는 runtime SVOO 동사가 없을 때 give 한 장, 대표 경로의 to 또는 for가 없을 때 연결 카드 한 장을 지급한다. 기록은 `entryGrants['stage.02']`이며 실제 bounded witness로 주어·IO·DO 경로를 확인한다. 부족하면 경고만 남기며 여러 장을 숨겨 지급하거나 제거 후 복구하지 않는다.

상점은 `shopId`와 세 상품·가격·구매 여부를 저장한다. 추첨은 `rng.shop`만 사용한다. 카드 가격 6/10/14, 룬 가격 18/24/32, 연마 8, 첫 유료 제거 6(성공 후 다음 가격 +2)은 명세 초깃값 그대로다. 연마와 제거는 각각 한 번이며 무료 보상 제거는 유료 제거 누적수에 영향을 주지 않는다. 교체 대상·제거 확인 전, 부족한 재화, 오래된 revision·commandId·itemId는 무손실로 거절한다.

보상은 전역 4~6 일반전, 7 보스전이다. `roundIndex===2`를 보스로 간주하지 않는다. 룬·카드·서비스를 세 칸에서 각각 뽑고 한 개를 얻는다. 현재 지역 관련 후보와 실제 적 종류를 사용한다.

## 저장·구버전 호환

IndexedDB 이름 `sentence-balatro-v0-1`, DB version 1, `profiles`/`slots`, 독립 `playerId`, 수동 3슬롯을 유지한다. 트랜잭션 완료 후에만 저장 성공을 표시한다. 원정 자동 저장·클라우드 동기화는 없다.

0.2 저장은 `contentVersions`, runtime `contentManifest`, Stage 2 진행, 입장 지급 이력, 상점 상품/가격/구매/서비스, 유료 제거 횟수, 장막 상태, 네 RNG를 포함한다. 초기 전투·보상·전투 사이·지역 완료·안정된 SHOP·구간 완료를 저장할 수 있다. 항구 소개 중에는 저장하지 않고 입장 처리 후 SHOP을 안전 지점으로 삼는다. 공격 연출 중에는 저장하지 않는다.

0.1.0/0.1.1 원정은 자동 확장하지 않는다. 기존 30/28장, HP, 명시 형태, 공개 보상, 강화·룬·재화·RNG를 유지하고 Stage 1의 `STAGE1_END`로 끝낸다. `registryForVersion`의 작은 레거시 view와 보상 분기가 앞으로 생성할 카드·룬 후보 및 순서도 보존한다. 미래 해금 ID를 삭제하지 않으며 새 프로필이나 새 identity로 바꾸지 않는다. 이전 프로필에서 새 0.2 원정을 시작하면 기존 도감·실적·실제 토파즈 해금을 이어받는다.

같은 seed가 모든 버전에서 같은 결과를 보장하지는 않는다. 동일 버전·설정·초기 해금·선택·RNG 상태에서 재현한다. 7전투 완료는 `storyClearCount`나 전체48전투 후속 난이도를 증가시키지 않는다. Stage 2 완료 기록은 별도 멱등 사건이며 `qualifiedRunIds`를 다시 늘리지 않는다.

## 검증과 원격 작업

`npm test`, `validate:data`, `test:decks`, `test:runs`, `node tools/simulate-entry.js`, `build`, `test:browser`, `test:e2e`의 현재 실행 방법은 README를 따른다. `test:browser`에는 별도 개발 서버가 필요하며 `test:e2e`는 production 하위경로 자체 서버를 쓴다. 현재 테스트 수·성공/실패·NOT RUN은 `TEST_REPORT_0.2.md`를 최종 근거로 삼는다. 실제 UI 완주, Controller 명령 완주, 합성 배치 fixture를 구분한다.

출발 main의 독립 참조로 만든 `tests/fixtures/legacy-reward-baseline-0.1.json`은 72개 레거시 보상/순서/RNG golden 사례다. `tools/simulate-entry.js`는 4모드×100개의 고정 seed에서 실제 초원을 진행한 뒤 입장과 상점 후 드로우를 검사한다. 특정 fixture HP를 낮춘 결과나 산술만으로 실제 완주를 주장하지 않는다.

소스는 Git 저장소 루트, 빌드는 `dist/`, 공개 경로는 `/grammardealer/`다. 기존 workflow는 PR에서 검증만 하며 main의 비PR 실행에서 성공한 build 이후에만 Pages를 배포한다. 0.2 작업 권한은 개발 브랜치 push와 PR 생성까지다. main 직접 push·merge·자동 merge·Pages 설정 변경·수동 공개 배포는 하지 않는다. 실제 원격 결과와 PR 주소는 최종 테스트/작업 보고를 확인한다.

## 후속 경계

Stage 3 이후 실제 전투, 총48전투 완성, 다른 캐릭터·난이도, 과거·완료·수동·관계절·5형식, 상점 추가 방문, 서버·랭킹, PWA는 미구현이다. roadmap의 48전투·상점6회·미래 해금 ID는 메타데이터로 보존한다. 실제 기기와 다른 브라우저 검증 한계는 `KNOWN_ISSUES.md`, 다음 작업은 `NEXT_STEPS.md`를 따른다.

## 0.11 표시·상점 순서 후속 패치

새 원정은 `config.shopFlowPolicy = BOSS_REWARD_FIRST_V1`로 기존 정규 5상점 및 마지막 준비 상점을 보스 보상 직후에 연다. Stage 4/8 입장 선택은 상점 준비에서, 지역 소개는 상점 종료 후에 처리한다. 표식이 없는 기존 저장은 예전 순서로 재개한다. 몬스터/최종 지역 명칭은 `src/ui/displayText.js`의 표시 별칭이며 저장 encounter를 개명하지 않는다. 실제 검증 및 한계는 [TEXT_SHOP_FLOW_REPORT.md](TEXT_SHOP_FLOW_REPORT.md)를 참고한다.
