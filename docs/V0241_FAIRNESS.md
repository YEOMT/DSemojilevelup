# v0.24.1 문장과 보스 대조표

[검증 요약](V0241_REPORT.md) · [지정 전투 검사](../tests/boss0241.test.js) · [하늘섬 실제 카드 검사](../tests/sky0241.test.js)

## 하늘섬

동봉한 `qa/check-sky.mjs`를 기준 커밋과 변경 트리에서 각각 실행했다. YES는 **절 연결 조건** 충족이다. 32문장 중 11개 누락을 수정했다. S30만 미완성이고 나머지 NO도 정상 공격이다. 표의 두 결과 열은 실행값이다. [원본 기대값](../tests/fixtures/sky0241.tsv)은 테스트에서만 읽는다.

|번호|제출|기준|변경|변경 후 분석|
|---|---|---|---|---|
|S01|I run and he runs.|YES|YES|VALID|
|S02|I run because I am happy.|YES|YES|VALID|
|S03|I think that he is kind.|YES|YES|VALID|
|S04|I think he is kind.|NO|YES|VALID|
|S05|The student that likes music is my friend.|NO|YES|VALID|
|S06|I like the book that he wrote.|NO|YES|VALID|
|S07|I like the book he wrote.|NO|YES|VALID|
|S08|I like the book which he wrote.|NO|YES|VALID|
|S09|The student who likes music is my friend.|NO|YES|VALID|
|S10|I know what he wants.|NO|YES|VALID|
|S11|I know where he lives.|NO|YES|VALID|
|S12|I know whether he is happy.|NO|YES|VALID|
|S13|I will go when he comes.|YES|YES|VALID|
|S14|If you work hard, you can do it.|YES|YES|VALID|
|S15|A child who runs likes a book I made.|NO|YES|VALID|
|S16|The problem is that he is tired.|NO|YES|VALID|
|S17|I think that he is happy because he likes music.|YES|YES|VALID|
|S18|I am happy but he is sad.|YES|YES|VALID|
|S19|I like that book.|NO|NO|VALID|
|S20|I read and write books.|NO|NO|VALID|
|S21|I like books and music.|NO|NO|VALID|
|S22|He is kind and honest.|NO|NO|VALID|
|S23|I know where to go.|NO|NO|VALID|
|S24|I enjoy reading books.|NO|NO|VALID|
|S25|I want to go home.|NO|NO|VALID|
|S26|He can run.|NO|NO|VALID|
|S27|He is reading a book.|NO|NO|VALID|
|S28|The book was written by him.|NO|NO|VALID|
|S29|Be happy!|NO|NO|VALID|
|S30|I am happy because|NO|NO|INVALID_CORE|
|S31|My friend and I play games.|NO|NO|VALID|
|S32|Can you help me?|NO|NO|VALID|

주절에서 시작해 선택된 구문 트리의 유한절과 실제 동사구, 연결 노드, 제출하고 사용한 사본, 관계절 자체 오류를 대조한다. S07은 book과 wrote를 표시한다. 생략된 접속사를 합성하지 않는다. 별개 룬의 조건과 후반 콤보 해금은 그대로다. S15·17에서도 지역 ×1.25는 한 번만 적용된다. 주절에 별도 일치 감점이 있는 **He like the book I read**와 관계절 자체가 잘못된 **I like the book that he write**를 구별한다.

### 연속 제출과 복원

같은 문지기에게 룬 없이 실물 카드 ID와 활용형을 지정했다. 매 제출마다 동일 명령을 재시도하고 정산 완료 뒤 직렬화·검증·복원을 거쳤다. 남은 턴은 3이다. [점수 표시](review/v0.24.1/impact.jpg) · [공격 기록](review/v0.24.1/sky.jpg)

|순서|지역 전 → 보스 전 → 최종 위력|HP|보호막과 기록|
|---|---|---|---|
|S19|153 → 153 → 76|1000 → 924|활성 유지. 연결 보호막이 피해를 절반으로 줄였어요.|
|S07|205 → 256 → 256|924 → 668|그 공격에서 해제. 두 절이 이어져 보호막이 깨졌어요!|
|S19|153 → 153 → 153|668 → 515|해제 유지. 보너스 없음|

실제 v0.24.0 소스의 RunController에서 S07로 보호막을 남긴 저장(기록 102), S03으로 해제한 저장(기록 395)을 각각 생성했다. v0.24.1에서 두 기록과 상태가 그대로 복원됐고 다음 S07은 양쪽 모두 256으로 처리해 HP 642·349가 남았다. 사용자 세이브에는 접근하지 않았다. 초기 0.4.0·0.5.0 캠페인의 고정 스냅샷은 그 시절 안내와 강조 사본을 보존한다.

## 활성 캠페인 전수 분류

`stageForRun`과 `getEncounter`에서 1~50을 조회했다. 별도 기믹을 가진 전투는 7·12·17·22·27·32·37·42·47·48·49·50이다. 3은 기본 문형 학습 보스, 44와 46은 일반전이다. 아래 수치는 매 사례를 독립 실행한 분석·공격 정산값이다. **보스 전 위력 → 최종 위력 / 타격 직후 남은 HP** 순서다. 회복·다음 턴 진행과 분리했다. 모든 행에 미완성 I am happy because를 대조했고 피해는 0이었다.

|전투와 안내|인정 근거와 결과|변형·경계|
|---|---|---|
|3 기본 문형|I run, 88 → 88 / 312|I like books도 보너스. I give you a book은 기본 문형 밖이지만 209 피해|
|7 주절 4형식|I gave him a book, 두 목적어로 장막 해제, 296 → 296 / 454|현재형·Give me a book도 해제. I gave a book to him은 3형식으로 236 → 59 / 691|
|12 활성 코어|I was helped 과거 수동 260 → 260 / 520. I have worked 현재 완료 181 → 181 / 339. I will be reading books 미래진행 332 → 332 / 0|I think he worked의 종속절 과거도 기존 코어에서 인정. I am helped의 p.p.만으로는 과거 불충족, 174 → 0 / 780. 현재 코어에 과거만 제출하면 106 → 0 / 520|
|17 절 연결|위 연속 제출 및 일반전 동일 근거|문법적으로 맞는 단문과 미완성을 구분|
|22 이번 턴의 봉인 사본|I make him work, 5형식 265 → 265 / 1035|to부정사·동명사도 지역 보너스. I run은 보너스 없이 71 피해. 실제 봉인 사본의 배치 차단·교환·같은 턴 재드로우는 별도 브라우저 검사|
|27 결정 표시 빙정|I run too, 첨가 부사로도 결정 5 → 4, 89 → 89 / 1511|I am too tired도 인정. 영구 too는 5 유지. 비교 보너스를 핵 파괴 조건으로 안내하던 문구 수정|
|32 검댕 비늘|I am reading books, 진행형으로 즉시 해제, 187 → 187 / 1713|완료·동명사·수동태도 인정. I made a book의 made는 과거형, 172 → 43 / 1857|
|37 같은 공격의 두 역할|A child who runs likes a book I made, 주격과 생략 목적격으로 해제, 727 → 727 / 1473|that과 which도 가능. 같은 역할 두 번, S07 단독은 해제 안 됨. 하늘섬의 조건을 이곳에 적용하지 않음|
|42 회복 저지|I think he is kind, 생략 내용절 323 → 323 / 2677|명시 that·간접의문문·가주어도 근거 있음. I know where to go는 239 피해, 저지 근거 없음|
|44 과거분사 분사구문|Helped by you, I smiled. 214 → 214 / 2686|현재분사 구문도 지역 대상. I was helped는 수동 주절, 145 피해|
|46 가정법 과거완료|If I had seen you, I would have helped you. 598 → 598 / 3202|가정법 과거도 지역 대상. I have worked는 101 피해|
|47 예견과 두 실|Seeing you, I smiled. 263 → 263 / 4737. 가정법 과거 607 → 607 / 4393|현재·과거분사 구문은 같은 실, 두 가정법도 같은 실. 일반 수동태 208 피해로 해제 없음. 기존 주절 반복 예견·가정법 우회·두 실과 옛 정책 분기는 그대로 유지|
|48 표면 구조|주절 문형·보유동사·제시 문법을 별도로 검사|성공마다 2겹에서 1겹. 오답은 2겹 유지|
|49 심층 구조|현재 과제의 주절 시제와 봉인 사본을 검사|종속절 과거와 명령문은 각각 주절 과거·현재 과제 불충족. 사본 재배치 뒤에도 해당 봉인 유지|
|50 자유 공격|I run, 71 → 71 / 9929|I gave him a book 237, I am happy 112. 직전 과제 제한 없음|

### 최종전 과제별 피해

각 행에 [테스트](../tests/boss0241.test.js)의 정석·변형·근접한 정상 문장·미완성 문장을 순서대로 적용했다. 숫자는 실제 HP 감소량이다. 과제 충족 여부는 수치와 별도로 판정 함수와 남은 방어막·봉인 해제 결과를 모두 검사했다. 48은 한 번에 한 겹, 49는 성공 시 해방 효과를 적용한다. 조건 미충족 자체가 모든 공격을 무효로 만들지는 않는다.

|전투|과제|정석|변형|근접|미완성|
|---|---|---:|---:|---:|---:|
|48|주절 4형식|237|198|236|0|
|48|보유동사 help|151|264|126|0|
|48|관계절|410|496|171|0|
|48|수동태|208|174|112|0|
|48|가주어|224|192|104|0|
|48|to부정사|201|264|190|0|
|48|가정법|486|684|518|0|
|48|현재분사 구문|211|185|187|0|
|48|과거분사 구문|245|234|208|0|
|49|현재|88|88|52|0|
|49|과거|106|116|275|0|
|49|현재진행|157|136|141|0|
|49|현재완료|181|282|145|0|
|49|will 미래|145|125|91|0|

기존 회귀검사로 코어 전환과 초과 피해, 전투 간 초기화, 37의 턴 간 누적 금지, 42의 처치 우선과 턴 종료 회복, 47의 예견 재적용과 마지막 실 해제, 최종 페이즈 경계도 확인했다. 지정 상태 결과를 자연 원정이나 승률로 해석할 수 없다.
