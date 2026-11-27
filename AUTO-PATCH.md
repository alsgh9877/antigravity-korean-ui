# 업데이트 후 한국어 자동 재적용

앱 업데이트는 설치 폴더의 `app.asar`를 공식 원본으로 교체합니다. v0.3.0은 번역 사전과 버전별 원본을 별도 보관하고, 교체를 감지하면 한국어 패치를 다시 만듭니다.

## 이 PC에 설치된 기능

- Rust 실행 파일이 파일 크기·수정 시각을 3초 간격으로 관찰합니다. 변경 후 안정화 시간을 두고 원본 전체와 패치 대상 파일을 검증합니다.
- 앱이 열려 있으면 새 원본을 백업하고 패치 후보를 준비합니다. 앱이 닫힌 뒤 파일을 교체합니다. 진행 중인 대화를 종료하거나 작업을 강제 중단하지 않습니다.
- Windows에 로그인하면 감시가 시작됩니다. `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`의 `AntigravityKoreanUI` 항목만 관리합니다.
- 원본과 상태는 설치한 패치 폴더의 `.patch-state/<앱 버전>/` 및 `.auto-state/`에 보관합니다. 기존 버전의 백업은 덮어쓰지 않습니다.
- 감시·상태·잠금·자동 실행·MCP 명령은 Rust가 담당합니다. ASAR 변환은 기존 Python 엔진, 화면 번역은 JavaScript를 사용합니다.

## 설치

Windows x64용 배포 ZIP을 고정 폴더에 풀고 Python 3.10 이상을 준비합니다. 소스 ZIP만 받은 경우 Rust 1.98.0에서 빌드한 실행 파일을 루트 폴더로 복사합니다.

```powershell
cargo build --manifest-path auto-patch/Cargo.toml --release --locked
Copy-Item -LiteralPath './auto-patch/target/release/AntigravityKoreanAuto.exe' -Destination './AntigravityKoreanAuto.exe'
```

이 폴더에서 설치 스크립트를 실행합니다.

```powershell
.\install-auto.ps1
.\auto.ps1 status
```

설치 위치와 Python 경로가 다를 때:

```powershell
.\install-auto.ps1 -AppDir 'D:\Apps\Antigravity' -Python 'C:\Python311\python.exe'
```

`enabled`, `startup_registered`, `watcher_running`이 모두 `true`이면 자동 감시와 로그인 자동 실행이 켜진 상태입니다. 설치 폴더를 이동하면 자동 실행 경로가 달라지므로 고정 위치를 사용합니다. 기존 경로와 충돌하면 설정을 보존하고 중단합니다.

## 상태와 처리 결과

```powershell
.\auto.ps1 status
.\auto.ps1 apply
.\auto.ps1 apply '{"dry_run":false}'
```

`apply`는 기본적으로 미리보기입니다. `dry_run:false`일 때 실제 백업·준비·적용을 수행합니다.

| 상태 | 의미 |
| --- | --- |
| `current` | 현재 소스의 한국어 패치가 설치됨 |
| `waiting_for_app_exit` | 백업·후보 준비 완료, 앱 종료를 기다림 |
| `applied` | 종료된 앱에 적용하고 해시 검증 완료 |
| `needs_review` | 알려진 패치 대상과 달라 자동 적용하지 않음 |
| `deferred` | 업데이트 중인 불완전 파일·잠금 등으로 보류 |

`patch.patchCurrent:true`는 현재 파일·백업·패치 소스가 일치한다는 뜻입니다. 실제 실행 중 화면은 앱 재실행 후 반영됩니다. Windows 재부팅 자체는 이 릴리스의 시험에 포함하지 않았으며, 자동 실행 등록·감시 프로세스 재기동·상태 복원은 시험했습니다.

## 지원 범위

2.35.0과 2.35.2는 검토한 원본 전체 SHA-256으로 식별합니다. 자동 모드에서는 다른 Antigravity 2.x 버전도 `dist/preload.js`, `dist/menu.js`, `dist/updater.js`의 전체 바이트가 검토본과 모두 같을 때만 호환 대상으로 인정합니다. ASAR 내부 무결성과 기존 소스 앵커도 검사합니다.

이것은 해당 모듈의 구조 호환 검사입니다. 미래 버전의 모든 화면과 기능을 미리 검수한 결과는 아닙니다. 파일 하나라도 달라지면 원본을 보존하고 `needs_review`로 남깁니다. 새로운 빌드의 검토 후 패치 프로그램을 갱신합니다. 인터넷에서 새 코드를 자동으로 내려받거나 실행하지 않습니다.

## 중지와 원본 복원

```powershell
.\disable-auto.ps1
```

자동 감시와 로그인 자동 실행이 함께 꺼집니다. Antigravity를 종료한 뒤 복원합니다.

```powershell
.\auto.ps1 restore
.\auto.ps1 restore '{"dry_run":false}'
```

기본 `restore`는 미리보기입니다. 실행 결과 `restored`이면 해당 버전의 백업 원본과 바이트 단위로 같습니다. 다시 자동 적용하려면 `install-auto.ps1`을 실행합니다. `.patch-state`는 복원이 필요할 때까지 보관합니다.

## AI 연결과 개발 검사

`AntigravityKoreanAuto.exe describe`가 실제 Rust 입력 타입에서 `status`, `apply`, `configure`, `restore`, `batch`의 JSON Schema를 생성합니다. `invoke`는 stdin으로 `{command,input}` JSON을 받아 같은 코어를 호출합니다. `configure`는 현재 `revision`을 요구하고 변경 명령의 기본값은 `dry_run:true`입니다. `batch`는 1~8개를 순서대로 실행하고 첫 오류에서 중단하며, 이전 완료 효과는 유지합니다.

이 PC에는 공통 `LocalMcpBridge`를 통해 `antigravity-korean` MCP로 등록했습니다. 공개 프로그램은 공통 `local-command-v1` 계약을 제공하며 별도 HTTP 서버나 외부 계정을 요구하지 않습니다. GUI 없는 실행 파일의 응답을 PowerShell에서 안정적으로 기다리도록 `auto.ps1`이 표준 입출력 파이프를 관리합니다.

```powershell
python tests/run_checks.py
cargo test --manifest-path auto-patch/Cargo.toml --locked
python tests/test_auto.py auto-patch/target/release/AntigravityKoreanAuto.exe
```

자동화 시험은 소유 ASAR 시험 자료를 교체해 업데이트를 재현합니다. 실제 앱의 공식 업데이트를 다시 설치한 시험과 구별합니다. [검증 기록](VALIDATION-v0.3.0.md)에 범위를 적었습니다.
