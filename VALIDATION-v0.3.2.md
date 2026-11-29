# v0.3.2 검증

2026-11-29, Windows 11 x64 / Rust 1.98.0 / Python 3.11에서 검사했다.

## 변경과 실제 화면

대화의 Windows 기본 팝업 메뉴와 복사·분할 하위 메뉴에 한국어 번역을 적용했다. App 2.36.0에서 읽은 대화와 읽지 않은 대화의 메뉴, 대화 이름·ID·프로젝트 이름, 오른쪽·아래쪽 분할의 실제 표시를 확인했다. [상세 화면 검증](VALIDATION-native-context-20261129.md)

표시 직전에 안정된 동작 ID를 검사해 고정 라벨을 변환한다. 콜백·단축키·선택 상태·팝업 옵션과 사용자 이름의 보존은 소유 시험 자료로 검사했다. 준비 후 잠금 등으로 교체가 중단돼도 기존 설치본을 다시 시도할 수 있고, 후보를 설치 완료로 보고하지 않는다. 실행 중 검사에서 Windows 확장 실행 경로를 정규화한다. 기존 독점 잠금과 원본·후보의 해시 및 재생성 검사를 유지한다.

## v0.3.2 개발 산출물 검사

| 검사 | 통과 |
| --- | ---: |
| ASAR 엔진·복구·경합·재시도 | 21 |
| DOM 번역 및 보호 영역 | 13 |
| 기본 대화상자·대화 메뉴·콜백 보존 | 9 |
| Rust 상태·스키마·잠금 | 7 |
| 실행 시 1회 확인·업데이트·복원 | 21 |
| 공통 연결기를 통한 stdio MCP | 7 |
| 합계 | 78 |

`cargo fmt --manifest-path auto-patch/Cargo.toml -- --check`, `cargo clippy --manifest-path auto-patch/Cargo.toml --locked --all-targets`, `cargo test --manifest-path auto-patch/Cargo.toml --locked`, `cargo build --manifest-path auto-patch/Cargo.toml --release --locked`를 통과했다.

MCP 검사는 별도의 소유 설정 폴더에서 초기 연결, 실제 입력 스키마의 도구 6개 발견, 상태 조회, 설정·적용 미리보기, 오래된 revision 거부와 일괄 호출을 확인했다. 사용 중인 앱·설정은 시험 대상으로 삼지 않았다. 실행 통합 검사는 컴파일한 소유 앱이 시작할 때 본 ASAR를 기록해 적용 시점을 확인한다.

최종 ZIP의 압축 해제 검사와 해시 목록은 [v0.3.2 릴리스](https://github.com/kimyoohan/antigravity-korean-ui/releases/tag/v0.3.2)에 기록한다. 원본 Google ASAR·실행 파일·자격 증명·사용자 대화는 배포물에 포함하지 않는다.

## 적용 범위

검토한 원본 2.35.0·2.35.2 또는 검토된 세 모듈이 동일한 호환 경로만 허용한다. 2.36.0의 검수는 위 메뉴 범위다. 실제 Google 업데이트 설치·OS 재부팅·앱 전체 기능의 재검수는 수행하지 않았다. 상시 감시와 Windows 로그인 자동 실행을 추가하지 않았다.
