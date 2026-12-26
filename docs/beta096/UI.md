# 시작 덱 선택과 공개 화면

시작 덱은 다음 새 원정에 적용된다. 선택 창은 정적 정의만 읽고 뽑기나 전투 명령을 실행하지 않는다. 현재 덱에는 체크를, 살펴보는 덱에는 테두리를 표시한다. 프로필을 전환하면 그 여행자의 마지막 유효한 선택을 불러온다.

추가 요청에 따라 잠긴 덱의 상징·이름·설명은 모두 `??`로 표시한다. 잠금과 해금 조건은 읽을 수 있다. 장수·룬·운영 카드·고유색과 접근성 이름에서도 정체를 드러내지 않는다. 현재 프로필이 열지 않은 덱은 다른 사람의 순위와 저장 슬롯에서도 가린다. 기록에 속한 ID는 보존하며 출처를 확인할 수 없는 구기록은 ‘기존’으로 표시한다.

## 화면 자료

| 단계 | 합성 프로필로 촬영한 화면 |
|---|---|
| 해금 전 표시 | [휴대폰](ui/webkit-390-locked.png) · [좁은 가로](ui/webkit-667-locked.png) · [PC](ui/chromium-1366-locked.png) · [공용 순위](ui/chromium-390-hall-hidden.png) · [기기 이력](ui/chromium-390-history-hidden.png) |
| 배포용 빌드 | [Chromium 새 프로필](ui/production-chromium-390-fresh.png) |
| 전투 조작 | [휴대폰](ui/chromium-390-edits.png) · [PC](ui/chromium-1366-edits.png) · [오른쪽 패널](ui/chromium-390-boss-panel.png) · [9개 화면 측정](ui/edits-chromium.json) |
| 로비와 선택 | [PC 로비](ui/chromium-1366-lobby.png) · [잠금 조건](ui/chromium-320-locked.png) · [세로](ui/chromium-390-collector.png) · [가로](ui/chromium-667-collector.png) · [다섯 상징](ui/chromium-1366-storyteller.png) · [입장](ui/chromium-320-intro.png) |
| 확인과 재개 | [뒷면](ui/webkit-390-back.png) · [편집자](ui/chromium-390-front.png) · [확인 전 재시작](ui/webkit-390-restart.png) · [이야기꾼](ui/chromium-390-second.png) · [소급 요약](ui/chromium-390-summary.png) |
| 저장과 결과 | [확인 쓰기 실패](ui/chromium-victory-retry.png) · [보상 복귀](ui/chromium-victory-reward.png) · [패배](ui/webkit-defeat-result.png) · [기기 이력](ui/chromium-390-history.png) · [공용 행 모형](ui/chromium-390-hall.png) · [원화 요청 차단](ui/chromium-offline-844-390.png) |

## 검사 방법과 범위

Node 24.19.0, Playwright 1.51.1, Chromium 134.0.6998.35와 WebKit 18.4의 가상 뷰포트에서 검사했다. 실제 사용자 기록과 운영 Firebase는 사용하지 않았다. 명예의 전당 화면에는 합성 행을 전달했다. 공개 계약과 전송 결과는 [전체 보고서](REPORT.md)를 참고한다.

```powershell
$env:VITE_HALL_FIRESTORE_ENABLED='false'
$env:SB_BASE_URL='http://127.0.0.1:5218/'
# 별도 터미널에서 npm run dev -- --host 127.0.0.1 --port 5218
node tests/beta096-ui-browser.mjs
node tests/beta096-ui-browser.mjs --privacy
node tests/beta096-ui-browser.mjs --seed
node tests/beta096-ui-browser.mjs --offline
node tests/beta096-unlock-browser.mjs
node tests/beta096-edit-browser.mjs --chromium
$env:SB_BASE_URL='http://127.0.0.1:5220/SyntaxAtlas/'
node tests/beta096-ui-browser.mjs --production
```

- 화면 검사는 320×568, 360×800, 390×844, 667×375, 844×390, 768×1024, 1024×768, 1366×768, 1920×1080을 사용했다. 해금 전 가림 요청을 받기 전에 두 엔진에서 각각 9개 크기의 선택·잠금·취소·뒤로가기·프로필 저장·전투 진입·연속 공개·재시작 경로를 확인했다. 확인 전 재시작 검사는 편집자를 다시 표시하고, 명시적으로 확인한 뒤에만 이야기꾼으로 이동한다. 반복 키와 두 번 누르기는 다음 화면으로 전달하지 않는다.
- 가림 적용 후 두 엔진의 9개 크기에서 네 덱을 하나씩 살펴보며 상징·제목·설명·접근성 이름과 선택 차단을 검사했다. WebKit에서 크기 변경 후 미리 보기가 줄어드는 문제를 수정하고 가로·태블릿과 큰 화면을 다시 확인했다. 원화 요청을 막고 네트워크를 끈 상태에서 상하좌우 안전 영역과 19px 설명문을 지정한 뒤 두 번 회전하고 여행자를 다시 선택했다.
- 전투 편집은 Chromium 9개 크기에서 확인했다. 휴대폰·태블릿은 합성 터치, PC는 마우스로 손패 한 장을 누르고 세 장을 조합대 맨 앞·중간·끝으로 끌었다. 룬 상세 보기와 순서 변경, 삽입 후 다시 열기를 검사했다. PC에서는 룬을 직접 끌어서 원래 순서로 되돌렸다. 320px 모의 터치에서 빠르게 끌고 떼자 직후 탭에 대해 브라우저가 눌림·해제만 전달하고 클릭은 보내지 않은 사례가 있었다. 마지막 지점에서 180ms 멈춘 다음 놓으면 이어지는 탭으로 룬이 열렸다.
- 같은 빌드에서 항구 수문장을 0.9.5·0.9.6 규칙으로 각각 배치했다. 보스의 외접 사각형과 오른쪽 정보 패널은 360px 폭에서 약 2,456→2,392px², 390px 폭에서 3,326→3,135px² 겹쳤다. 투명 여백까지 포함한 수치다. 390px에서는 닻 끝이 패널 뒤에 일부 들어간다. 나머지 일곱 크기와 모든 왼쪽 패널의 교차 면적은 0이었다. 두 패널끼리는 겹치지 않았다.
- 승패 검사는 같은 별명을 가진 두 프로필 중 두 번째에만 미확인 해금을 지정했다. `school-wednesday` 첫 전투의 실제 카드와 명령으로 저장 슬롯을 만들었다. 승리 경로는 보장된 형태를 직접 선택해 공격하고, 패배 경로는 마지막 턴까지 준비했다. 확인 상태의 첫 IndexedDB 쓰기를 한 번 실패시켰다. 재시도 후 기존 보상 또는 패배 결과로 돌아가고 첫 번째 프로필은 잠긴 채 유지됐다.
- Chromium 승리 시 종이·공명·봉인 해제에 대응하는 기존 효과음 요청이 각각 한 번 성공했다. WebKit에서는 세 요청 모두 올바른 공개 단계에서 호출됐고 오디오 서비스가 재생 실패를 반환했다. 음소거한 패배 경로의 호출은 양쪽 모두 0건이었다. 스피커 청취나 실기기 잠금 해제는 확인하지 않았다.
- 두 엔진 모두 `school-wednesday`에서 시작 덱을 한 번도 둘러보지 않은 경우와 20회 둘러본 경우의 수집가 원정 시작 상태를 대조했다.
- 두 엔진에서 `/SyntaxAtlas/` 경로의 배포용 빌드로 원화 경로와 해상도, 잠금 표시를 확인했다. 새 이름을 직접 입력해 여행자로 원정을 시작하고 페이지를 다시 열었을 때 같은 이름과 선택을 불러왔다.
- 제공된 1536×1024 RGBA 원본을 그대로 배포 자산에 넣었다. 512 정사각형 여섯 칸을 동일 비율로 그린다. 디코딩은 게임 진입을 기다리게 하지 않는다. 원화 요청 실패 시에도 해금된 덱의 이름과 선택·확인은 계속 쓸 수 있다. 실제 주소창·노치가 있는 물리 기기와 OS 글자 확대는 미검증이다.
