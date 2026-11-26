# Antigravity Korean UI

Windows용 Antigravity 데스크톱 앱의 메뉴, 버튼, 설정 설명을 한국어로 표시하는 커뮤니티 패치입니다. UI 문구 580개와 일부 동적 안내를 번역합니다.

**검증 대상은 Antigravity App 2.35.0, Windows 11 x64입니다.** 앱 버전과 원본 파일 해시가 일치하는 빌드에 적용됩니다. 다른 버전은 검토 후 별도로 지원할 예정입니다.

[English guide](README.en.md) · [출처와 라이선스](NOTICE.md)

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

새 대화, 자동화, 사용자 설정과 설정창의 일반·앱 설정·화면 테마·단축키·알림·모델·브라우저 메뉴에서 번역을 볼 수 있습니다. 대화 본문, 코드 편집기, 터미널과 입력값은 보호 선택자로 제외합니다. 화면별 검증 범위는 [검증 기록](VALIDATION.md)에 적었습니다.

설치 위치가 다르면 각 명령에 `--app-dir`를 지정합니다.

```powershell
python patch.py prepare --app-dir "D:\Apps\Antigravity"
python patch.py install --app-dir "D:\Apps\Antigravity"
```

백업은 기본적으로 이 저장소의 `.patch-state\2.35.0`에 저장합니다. `--state-dir "D:\Backups\Antigravity-Korean"`를 지정하면 해당 폴더를 사용합니다. 같은 백업 위치를 적용과 복구 명령에 사용합니다.

## 복구와 업데이트

앱을 종료한 뒤 다음 명령으로 원본을 복구합니다.

```powershell
python patch.py restore
```

복구는 설치 당시 백업의 해시를 검증한 뒤 수행합니다. 앱 업데이트나 다른 패치로 현재 파일이 바뀌면 덮어쓰기를 중단합니다. `.patch-state` 폴더는 복구가 필요할 때까지 보관합니다.

앱 업데이트로 내부 UI 파일이 교체되면 한국어 패치도 해제될 수 있습니다. 이 릴리스의 버전 검사는 2.35.0에 고정되어 있습니다. 최신 앱 버전용 패치는 별도 검증 후 공개합니다.

## 번역과 검증

번역 사전은 `locales/ko-KR.json`, UI 변환 코드는 `ui-ko.js`, 적용·복구 도구는 `patch.py`에 있습니다. 기본 번역의 일부는 hermits-diner의 MIT 라이선스 사전에서 가져왔습니다. 저작권 고지와 원본 라이선스를 포함합니다. [출처](NOTICE.md)

개발 검증 명령은 다음과 같습니다. Python 테스트가 ASAR 변환, 변조 감지, 적용·복구와 재시도 동작을 검사합니다. Node.js가 설치된 환경에서는 생성된 JavaScript의 구문도 검사합니다.

```powershell
python -m unittest discover -s tests -v
```

문구 수정은 번역 사전의 영어 키와 한국어 값을 함께 보내 주세요. 버전 호환성 제보에는 앱 버전, OS와 개인 정보를 가린 오류 메시지를 포함하면 됩니다.
