# Antigravity Korean UI

Windows용 Antigravity 데스크톱 앱의 메뉴, 버튼, 권한 설명과 오류 안내를 한국어로 표시하는 커뮤니티 패치입니다. **v0.3.0은 앱 업데이트 후 한국어 자동 재적용을 추가합니다.** 고정 문구 3,352개와 동적 문구 368개 유형을 사용합니다.

검토한 원본은 **Antigravity App 2.35.0과 2.35.2, Windows 11 x64**입니다. 앱 버전·원본 전체 SHA-256을 검사하고, 자동 모드의 추가 호환 조건은 [자동 적용 설명서](AUTO-PATCH.md)에 적었습니다.

[최신 배포](https://github.com/kimyoohan/antigravity-korean-ui/releases/latest) · [English guide](README.en.md) · [검증 기록](VALIDATION-v0.3.0.md) · [출처와 라이선스](NOTICE.md)

## 수동 적용

Python 3.10 이상과 이 저장소가 필요합니다. Antigravity에서 작업을 마치고 앱을 종료한 뒤 이 폴더에서 실행합니다.

```powershell
python patch.py status
python patch.py prepare
python patch.py install
```

`prepare`가 버전별 원본을 백업하고 후보 파일을 만듭니다. `install` 결과가 `installed`이면 앱을 다시 실행합니다. 기본 설치 경로는 `%LOCALAPPDATA%\Programs\Antigravity`이며, 다른 설치 위치는 각 명령에 `--app-dir 'D:\Apps\Antigravity'`를 지정합니다.

백업은 `.patch-state/<실제 앱 버전>/`에 저장합니다. `--state-dir`로 백업 루트를 정했다면 적용과 복원에 같은 경로를 사용합니다. 이전 0.1.x/0.2.x 패치의 백업 폴더도 그대로 사용합니다.

## 자동 재적용

Windows x64 배포 ZIP을 고정 폴더에 풀고 다음을 실행합니다. 소스만 받았다면 [빌드 방법](AUTO-PATCH.md#설치)으로 Rust 실행 파일을 먼저 만듭니다.

```powershell
.\install-auto.ps1
.\auto.ps1 status
```

`enabled`, `startup_registered`, `watcher_running`이 모두 `true`이면 켜진 상태입니다. Windows 로그인 시 감시를 시작하고 앱 업데이트를 감지하면 새 원본을 백업합니다. **앱이 닫힌 뒤 호환되는 패치를 자동으로 재적용합니다.** 업데이트가 앱을 곧바로 다시 열었다면 앱 종료를 기다리며, 사용 중인 작업을 강제 종료하지 않습니다.

패치 대상 파일 3개의 전체 바이트가 검토본과 같은 Antigravity 2.x 업데이트를 추가로 처리합니다. 파일이 달라지면 원본을 보존하고 `needs_review`로 남깁니다. 새 코드를 인터넷에서 자동으로 내려받거나 실행하지 않습니다. [전체 사용법과 상태 해석](AUTO-PATCH.md)

## 중지와 원본 복원

자동 감시를 사용 중이라면 먼저 끕니다.

```powershell
.\disable-auto.ps1
```

앱을 종료한 뒤 복원합니다.

```powershell
python patch.py restore
```

복원은 현재 파일과 해당 버전 백업의 해시를 검사합니다. 알 수 없는 파일 변경이나 업데이트가 있으면 덮어쓰기를 중단합니다. `.patch-state`는 복원이 필요할 때까지 보관합니다. 다시 켤 때는 `install-auto.ps1`을 실행합니다.

## 번역과 검증

`locales/ko-KR.json`, `locales/ko-KR.patterns.json`이 번역 사전이며 `translation-core.js`를 화면과 기본 대화상자에서 함께 사용합니다. 대화 본문, 코드 편집기, 터미널, 입력값과 외부 웹 페이지는 보호 영역으로 제외합니다. 기본 번역 일부는 hermits-diner의 MIT 라이선스 사전에서 가져왔습니다. [출처](NOTICE.md)

```powershell
npm ci --ignore-scripts --no-audit --no-fund
python tests/run_checks.py
cargo test --manifest-path auto-patch/Cargo.toml --locked
cargo build --manifest-path auto-patch/Cargo.toml --release --locked
python tests/test_auto.py auto-patch/target/release/AntigravityKoreanAuto.exe
```

Node.js와 jsdom, Rust 도구는 개발 검사·빌드용입니다. 배포 실행 파일 사용자는 Rust나 Node.js 없이 Python으로 사용할 수 있습니다. 자동화 시험은 소유 ASAR 시험 자료를 교체하며 실제 Google 앱 업데이트나 계정을 사용하지 않습니다. 설치된 앱의 검사 범위와 남은 영어 안내는 [검증 기록](VALIDATION-v0.3.0.md)에 구분했습니다.
