# 자동 재적용 설계 근거

아래는 v0.3.0의 설계 기록입니다. v0.3.1에서는 상시 감시와 로그인 자동 실행을 제거하고, 전용 바로가기 실행 시 한 번만 검사·적용하도록 변경했습니다. 현재 사용법은 [AUTO-PATCH.md](AUTO-PATCH.md)에 있습니다.

2026-11-27에 문서와 실제 Windows 실행 결과를 대조했습니다.

| 필요 기능 | 참고 자료·선택 | 이 프로그램의 구현·검사 |
| --- | --- | --- |
| 업데이트 후 원본 보관·재적용 | [Spicetify backup/apply 명령](https://spicetify.app/docs/cli/commands)의 동작 구분을 참고. 해당 제품을 직접 실행한 검사는 아님 | 실제 버전별 백업과 후보 준비·설치를 분리. 소유 ASAR 두 버전 교체·바이트 동일 복원 시험 |
| 로그인 자동 실행 | [Microsoft Run/RunOnce](https://learn.microsoft.com/en-us/windows/win32/setupapi/run-and-runonce-registry-keys) | 현재 사용자 Run 항목 하나만 추가·제거. 실제 등록·감시 재기동 확인, OS 재부팅 미실행 |
| 호출자가 종료돼도 독립 감시 | [CreateProcessW의 handle inheritance](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw) | 핸들 상속 false로 시작. MCP/PowerShell 호출이 감시 종료까지 기다리지 않고 반환되는지 검사 |
| 중복·복원 경쟁 방지 | [fs2 0.4.3 FileExt](https://docs.rs/fs2/0.4.3/fs2/trait.FileExt.html), Win32 실행 파일 공유 잠금 | 감시 단일 실행·작업 잠금·설정 revision. 실행 파일 잠금 중 새 프로세스 시작 거절 시험 |
| AI 기능 발견·실행 | [Schemars 1.2.3](https://docs.rs/schemars/1.2.3/schemars/)와 기존 공통 local-command-v1 | Rust 입력 타입에서 스키마 생성, 같은 실행 코어의 CLI/MCP 호출. 실제 stdio 클라이언트·잘못된 입력·batch 시험 |

기존 Python 패치 엔진을 유지해 ASAR와 번역 동작을 보존하고, 상주 감시·Windows 수명 관리만 Rust로 구현했습니다. 새 Python 상주 프로세스, 별도 HTTP 서버, 동적 JavaScript 실행기는 추가하지 않았습니다. 제작 중에는 도구 호출을 코드로 조합했으며 제품 명령은 고정된 도메인 호출입니다.

파일 변경 관찰은 표준 라이브러리의 메타데이터 조회를 사용합니다. `notify`의 OS 이벤트 감시도 조사했지만 설치 프로그램이 폴더 전체를 교체하는 상황과 재감시 처리를 고려해 3초 메타데이터 검사로 정했습니다. 대기 중 큰 ASAR를 매번 해싱하거나 로그를 반복 기록하지 않습니다. 자원 사용에 대한 일반적인 성능 수치는 보장하지 않습니다.

호환 검사는 원본 전체 해시를 우선하며 자동 모드의 추가 허용은 Antigravity 2.x의 패치 대상 세 모듈 전체 SHA-256이 같을 때뿐입니다. 전체 새 버전의 기능 검수와 구별합니다. 모듈 변경, 다른 패치, 버전별 백업 충돌은 덮어쓰지 않습니다.

안전한 종료를 원격 대화 API에 의존시키지 않았습니다. 그 API 계약은 앱 업데이트에 따라 별도 검토가 필요하므로 자동 패치는 자연 종료를 기다립니다. 사용자는 업데이트 이후 영어로 열린 앱을 닫으면 됩니다. 다음 실행 전에 적용 상태를 조회할 수 있습니다.
