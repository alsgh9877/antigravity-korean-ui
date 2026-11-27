# Antigravity Korean UI

Windows용 Antigravity 데스크톱 앱의 메뉴, 버튼, 권한 설명과 오류 안내를 한국어로 표시하는 커뮤니티 패치입니다. **v0.2.1은 고정 문구 3,352개와 시간·개수 등이 바뀌는 문구 368개 유형**을 지원합니다.

**검증 대상은 Antigravity App 2.35.0, Windows 11 x64입니다.** 앱 버전과 원본 파일 해시가 일치하는 빌드에 적용됩니다. 다른 버전은 검토 후 별도로 지원할 예정입니다.

[최신 배포](https://github.com/kimyoohan/antigravity-korean-ui/releases/latest) · [English guide](README.en.md) · [v0.2.1 검증](VALIDATION-v0.2.1.md) · [출처와 라이선스](NOTICE.md)

v0.2.1은 쓰기 권한 요청창의 질문·이번 한 번/이 대화/항상 허용 선택지와 거절 입력 안내를 보완합니다. 강조된 경로·URL을 보존한 채 앞뒤 문장을 번역하며, 진행 상태·파일 변경 수·실행 중 도움말도 추가했습니다.

## 준비

- 공식 경로에서 설치한 Windows용 Antigravity App 2.35.0
- Python 3.10 이상
- 이 저장소를 내려받거나 복제한 폴더

기본 설치 경로는 `%LOCALAPPDATA%\Programs\Antigravity`입니다. 작업에 필요한 저장 공간은 수십 MB입니다. 번역 코드는 외부 네트워크 요청 없이 로컬 앱 화면에서 실행됩니다.

## 적용

1. Antigravity에서 진행 중인 작업을 마치고 앱을 종료합니다.
2. 이 저장소 폴더에서 다음 명령을 실행합니다.

```powershell
python patch.py status
python patch.py prepare
python patch.py install
```

`prepare`는 원본을 백업하고 패치 후보를 생성합니다. `install` 결과가 `installed`이면 시작 메뉴에서 Antigravity를 다시 실행합니다.

새 대화, 자동화, 사용자 설정과 설정창의 일반·앱 설정·화면 테마·단축키·알림·모델·브라우저 메뉴에서 번역을 볼 수 있습니다. 대화 본문, 코드 편집기, 터미널과 입력값은 보호 선택자로 제외합니다. 화면별 검증 범위는 [검증 기록](VALIDATION-v0.2.1.md)에 적었습니다.

설치 위치가 다르면 각 명령에 `--app-dir`를 지정합니다.

```powershell
python patch.py prepare --app-dir "D:\Apps\Antigravity"
python patch.py install --app-dir "D:\Apps\Antigravity"
```

백업은 기본적으로 이 저장소의 `.patch-state\2.35.0`에 저장합니다. `--state-dir "D:\Backups\Antigravity-Korean"`를 지정하면 해당 폴더를 사용합니다. 같은 백업 위치를 적용과 복구 명령에 사용합니다.

## v0.1.0 또는 v0.2.0에서 업그레이드

이 저장소의 `patch.py`로 이전 버전을 적용했다면 원래 `.patch-state` 폴더를 유지합니다. 앱을 종료한 뒤 같은 저장소 폴더의 소스를 v0.2.1으로 바꾸고 `prepare`, `install`을 실행하면 됩니다. 기존 상태 기록에서 원본을 가져와 새 패치를 만들므로 먼저 원본으로 복구할 필요가 없습니다.

새 버전을 다른 폴더에 풀었다면 이전 백업 위치를 명시합니다. 다음은 이전 버전이 `G:\도구\antigravity-korean-ui-v0.1.0`에 있는 예시입니다.

```powershell
python patch.py prepare --state-dir "G:\도구\antigravity-korean-ui-v0.1.0\.patch-state"
python patch.py install --state-dir "G:\도구\antigravity-korean-ui-v0.1.0\.patch-state"
```

`prepare` 결과에 `translations: 3352`, `patterns: 368`이 표시되고 `install`이 `installed`를 반환하면 적용된 것입니다. 복구할 때도 같은 `--state-dir`를 사용합니다.

## 복구와 업데이트

앱을 종료한 뒤 다음 명령으로 원본을 복구합니다.

```powershell
python patch.py restore
```

복구는 설치 당시 백업의 해시를 검증한 뒤 수행합니다. 앱 업데이트나 다른 패치로 현재 파일이 바뀌면 덮어쓰기를 중단합니다. `.patch-state` 폴더는 복구가 필요할 때까지 보관합니다.

앱 업데이트로 내부 UI 파일이 교체되면 한국어 패치도 해제될 수 있습니다. 이 릴리스의 버전 검사는 2.35.0에 고정되어 있습니다. 최신 앱 버전용 패치는 별도 검증 후 공개합니다.

## 번역과 검증

번역 사전은 `locales/ko-KR.json`, 동적 문구는 `locales/ko-KR.patterns.json`에 있습니다. `translation-core.js`를 화면과 기본 대화상자에서 함께 사용하며 `ui-ko.js`가 새로 나타나는 요소와 접근성 문구를 처리합니다. 적용·복구 도구는 `patch.py`입니다. 기본 번역의 일부는 hermits-diner의 MIT 라이선스 사전에서 가져왔습니다. 저작권 고지와 원본 라이선스를 포함합니다. [출처](NOTICE.md)

전체 개발 검사는 Python과 Node.js 24.15 이상(24.x), 개발용 jsdom을 사용합니다. GitHub Actions에서도 같은 명령을 실행합니다.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
python tests/run_checks.py
```

검사는 패치·업그레이드·복구 15개, 화면 동작 13개, 기본 대화상자와 업데이트 메뉴 6개로 구성됩니다. 설치된 앱이나 계정 없이 자체 시험 자료로 실행합니다. 앱에 패치를 적용하는 사용자는 Python만 있으면 되며 Node.js나 jsdom은 필요하지 않습니다. v0.2.0의 실제 앱 11개 화면 기록과 이번 버전의 검증 범위는 [검증 기록](VALIDATION-v0.2.1.md)에 별도로 적었습니다.

권한창의 분리된 문구를 재현하는 화면 시험 자료는 `node tests/render_permission_fixture.cjs`로 생성합니다. 경로 원문과 DOM 요소·이벤트 처리 보존을 별도로 검사하며, 실제 권한을 승인하지 않습니다.

문구 수정은 번역 사전의 영어 키와 한국어 값을 함께 보내 주세요. 버전 호환성 제보에는 앱 버전, OS와 개인 정보를 가린 오류 메시지를 포함하면 됩니다.
