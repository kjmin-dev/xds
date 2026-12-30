# xds

[English](README.md)

[![npm](https://img.shields.io/npm/v/@xds/cli?label=npm)](https://www.npmjs.com/org/xds)
[![@xds/tokens downloads](https://img.shields.io/npm/dm/@xds/tokens?label=%40xds%2Ftokens)](https://www.npmjs.com/package/@xds/tokens)
[![pub.dev](https://img.shields.io/pub/v/xds_ui?label=pub.dev)](https://pub.dev/packages/xds_ui)
[![pub.dev downloads](https://img.shields.io/pub/dm/xds_ui?label=pub.dev)](https://pub.dev/packages/xds_ui)
[![pub points](https://img.shields.io/pub/points/xds_ui)](https://pub.dev/packages/xds_ui/score)
[![Maven Central](https://img.shields.io/maven-central/v/io.github.kjmin-dev/xds-ui?label=Maven%20Central)](https://central.sonatype.com/artifact/io.github.kjmin-dev/xds-ui)
[![crates.io](https://img.shields.io/crates/v/xds-ui?label=crates.io)](https://crates.io/crates/xds-ui)
[![SwiftPM](https://img.shields.io/github/v/tag/kjmin-dev/xds-swift?label=SwiftPM)](https://github.com/kjmin-dev/xds-swift)

**서로 다른 스택에, 하나의 디자인 시스템.** 웹은 React·Solid·Vue·Svelte, 모바일은 React Native·Compose·Flutter, 데스크톱은 Rust(GPUI)를 사용해도 같은 브랜드와 컴포넌트 규칙을 유지합니다. 기존 앱에 npm, Maven Central, crates.io, pub.dev에서 배포된 라이브러리를 설치하거나, `xds` CLI로 필요한 클라이언트만 골라 독립 저장소를 스캐폴딩할 수 있습니다. 공유 범위, 스택별 경계, 검증 기준은 [왜 xds인가](docs/why-xds.md)(영문)를 참고하세요.

![웹과 데스크톱 디자인 프리뷰](docs/images/overview.png)

![React Native와 Compose Multiplatform 디자인 프리뷰](docs/images/mobile.png)

| 클라이언트 | 실행 환경 | 스택 | 컴포넌트 | 앱 |
| --- | --- | --- | --- | --- |
| `web-react` | 브라우저 | React 19, Vite, Tailwind v4, Zag.js | `packages/ui`, `packages/ui-core` | `apps/web` |
| `web-solid` | 브라우저 | SolidJS 2, Vite, Tailwind v4, Zag.js | `packages/ui-solid`, `packages/ui-core` | `apps/web-solid` |
| `web-vue` | 브라우저 | Vue 3, Vite, Tailwind v4, Zag.js | `packages/ui-vue`, `packages/ui-core` | `apps/web-vue` |
| `web-svelte` | 브라우저 | Svelte 5, Vite, Tailwind v4, Zag.js | `packages/ui-svelte`, `packages/ui-core` | `apps/web-svelte` |
| `desktop-electron` | macOS, Windows, Linux | Electron, Chromium | 선택한 웹 앱 | `apps/desktop-electron` |
| `desktop-tauri` | macOS, Windows, Linux | Tauri 2, WebView | 선택한 웹 앱 | `apps/desktop-tauri` |
| `desktop-gpui` | macOS | Rust, GPUI, GPUI Component | `crates/acme-ui` | `apps/desktop` |
| `rust-nsh` | macOS, Windows, Linux, iOS, Android | Rust, Native Shell (NSH) | `crates/acme-ui-nsh` | `apps/nsh` |
| `ts-nsh` | macOS, Windows, Linux, iOS, Android | TypeScript (TSX), Native Shell (NSH) | `crates/acme-ui-nsh` | `apps/nsh-ts` |
| `mobile-react-native` | iOS, Android | React Native, Expo | `packages/ui-native` | `apps/mobile` |
| `kotlin-compose` | Android, iOS, 데스크톱 | Kotlin Multiplatform, Compose Multiplatform | `kotlin/ui` | `kotlin/androidApp`, `kotlin/iosApp`, `kotlin/desktopApp` |
| `dart-flutter` | Android, iOS | Dart, Flutter widgets | `flutter/ui` | `flutter/app` |
| `ios-swiftui` | iOS | Swift, SwiftUI, UIKit | `swift/ui` | `swift/app` |

웹 클라이언트들은 한 프로젝트에 함께 넣을 수 있습니다. 각각 디렉터리, 포트, `mise` 별칭이 따로 있습니다. `packages/ui-core`에는 웹 라이브러리들이 함께 쓰는 것(prop 타입, 클래스 레시피, 스타일시트)이 있어서, 프레임워크별 라이브러리는 컴포넌트만 더하고 웹 클라이언트들은 같은 모습과 동작을 가집니다.

`acme`는 플레이스홀더 이름이며, `xds create` 실행 시 입력한 프로젝트 이름으로 치환됩니다.

## 시작하기

xds는 기존 앱에 [배포된 라이브러리](docs/library.md)(영문)를 설치해 쓰거나, `xds` CLI로 새 프로젝트를 스캐폴딩하는 두 가지 방식으로 시작할 수 있습니다.

```sh
xds create my-app
```

`xds`를 실행하면 프로젝트 이름, 포함할 클라이언트, 컬러 테마를 차례로 입력받아 선택한 클라이언트만 포함된 저장소를 생성합니다. 테마 목록을 이동할 때마다 터미널에 해당 테마의 미리보기가 바로 렌더링됩니다. 각 프롬프트는 기본값(디렉터리 이름, React 웹 클라이언트, indigo 테마)이 선택된 상태로 시작하며, `--yes`를 전달하면 묻지 않고 이 기본값을 사용합니다.

```sh
# 질문 없이 만들기:
xds create my-app --name orbit --targets web-react,kotlin-compose --theme ocean
xds create orbit-desktop --name orbit --targets desktop-electron --wrap web-vue
xds add desktop-gpui          # 나중에 클라이언트 추가
xds remove desktop-gpui       # 클라이언트 제거
xds upgrade                   # 이 버전의 xds로 프로젝트 올리기 (xds diff로 미리 보기)
xds theme sunset              # 나중에 테마 변경
```

![xds가 터미널에 출력하는 테마 미리보기](docs/images/themes.png)

### xds 설치

npm(`@xds/cli`)으로 설치하거나 `npx`로 바로 실행할 수 있습니다.

```sh
npm install --global @xds/cli
# 또는 전역 설치 없이 바로 실행:
npx @xds/cli create my-app
```

또는 macOS·Linux에서는 설치 스크립트로 단독 바이너리를 설치할 수 있습니다.

```sh
curl -fsSL https://raw.githubusercontent.com/kjmin-dev/xds/main/install.sh | sh
```

Windows에서는 PowerShell에서 실행하세요.

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kjmin-dev/xds/main/install.ps1 | iex"
```

설치된 CLI(및 내장 MCP 서버)는 `xds self-update`로 업데이트할 수 있습니다(`xds self-update --check`로 먼저 확인).

저장소를 클론해 소스에서 직접 빌드할 수도 있습니다.

```sh
git clone https://github.com/kjmin-dev/xds && cd xds
mise install
cargo install --path cli
```

전체 명령어와 선택한 클라이언트만 추출하는 방식, 새로운 클라이언트 스택을 추가하는 방법은 [CLI 문서](docs/cli.md)(영문)를 참고하세요.

## 코딩 에이전트와 함께 쓰기

`xds`는 터미널에서 직접 작업할 때나 코딩 에이전트를 사용할 때 디자인 시스템의 구성을 조회하는 명령어도 제공합니다.

```sh
xds tokens button.primary                         # 라이트·다크 모드의 토큰 값
xds components Button                             # 옵션, 상태, 클라이언트별 소스 파일
xds contrast text.secondary background.surface    # 두 모드의 WCAG 명암비
xds doctor                                        # 프로젝트 상태가 일관적인지 확인
```

모든 명령어는 구조화된 출력을 위한 `--json` 플래그를 지원합니다. 또한 코딩 에이전트와 연동할 수 있는 세 가지 방법을 제공합니다.

- `AGENTS.md`에는 디자인 시스템의 규칙과 관례가 정리되어 있습니다. `xds create`로 새 프로젝트를 생성하면 선택한 클라이언트에 맞는 내용만 담긴 `AGENTS.md`가 함께 생성됩니다.
- `skills/xds`는 [Agent Skill](https://agentskills.io)입니다. `npx skills add kjmin-dev/xds`로 설치하거나, Claude Code에서는 `/plugin install xds --marketplace kjmin-dev/xds`로 설치할 수 있습니다.
- `xds mcp`는 동일한 명령어(`self_update` 포함)를 MCP 도구로 노출하는 stdio 기반 Model Context Protocol 서버입니다. `claude mcp add xds -- xds mcp`로 등록하거나, 사전 설치 없이 npm으로 `claude mcp add xds -- npx -y @xds/cli@latest mcp`처럼 바로 연결할 수 있습니다.

JSON 출력 형식과 종료 코드에 대한 자세한 내용은 [CLI 문서](docs/cli.md#for-scripts-and-agents)(영문)를 참고하세요.

## 주요 구성

- `design/tokens`에는 DTCG 형식의 디자인 토큰이 들어 있습니다. 컬러 팔레트, 라이트·다크 모드 시맨틱 컬러, 컴포넌트 전용 컬러, 타이포그래피 역할, 여백, 모서리 반경, 모션, 그림자, 포인터 및 터치 입력 환경별 컨트롤 크기를 정의합니다.
- `design/themes`에는 `indigo`(기본값), `ocean`, `forest`, `sunset`, `plum` 다섯 가지 컬러 테마가 있습니다. 각 테마는 강조색(accent) 단계와 무채색(neutral) 단계로 구성되며, 모든 테마가 전체 명암비 검사를 통과합니다.
- `tools/design-build`는 토큰을 CSS 커스텀 프로퍼티, Tailwind 테마, TypeScript 상수, Rust 상수, Compose 값, Dart 상수, Swift 상수로 컴파일합니다. 외부 의존성 없이 Node만으로 실행되며, 색상 조합의 명암비가 WCAG 기준에 미달하면 빌드가 실패합니다.
- 모든 클라이언트는 동일한 이름과 옵션을 가진 컴포넌트를 구현합니다: <!-- components: written by `mise run tokens` from design/components.json -->
  Accordion,
  AgentApproval,
  AlertDialog,
  AppShell,
  AspectRatio,
  Avatar,
  AvatarStack,
  Badge,
  Banner,
  BarList,
  Breadcrumb,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  Chart,
  Checkbox,
  CheckboxGroup,
  Chip,
  ChipBar,
  CodeBlock,
  Collapsible,
  ColorPicker,
  Combobox,
  Conversation,
  CopyButton,
  CountBadge,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  DescriptionList,
  Dialog,
  DiffView,
  Divider,
  EmptyState,
  Fieldset,
  FileUpload,
  FormField,
  FormWizard,
  Icon,
  IconButton,
  InputGroup,
  Lightbox,
  Link,
  ListRow,
  MediaCard,
  Menu,
  Message,
  Meter,
  NativeSelect,
  NumberField,
  Pagination,
  PinInput,
  Popover,
  ProgressBar,
  ProgressRing,
  PromptInput,
  RadioGroup,
  Rating,
  Reasoning,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Select,
  Sidebar,
  Skeleton,
  Slider,
  SortableList,
  Sources,
  Sparkline,
  Spinner,
  SplitButton,
  Spoiler,
  Stack,
  StatCard,
  StatusDot,
  Steps,
  Switch,
  Table,
  Tabs,
  TagInput,
  Text,
  TextField,
  Thumbnail,
  Timeline,
  TimePicker,
  Toast,
  ToastQueue,
  ToggleGroup,
  ToolCall,
  Tour,
  Tracker. <!-- /components -->
  터치 기반의 네 클라이언트(React Native, Compose, Flutter, SwiftUI)에는 TopBar, TabBar, NavigationRail, BottomSheet가, 포인터 기반의 클라이언트(네 웹 클라이언트와 GPUI)에는 Drawer, HoverCard, Kbd, Splitter, Tooltip, TreeView가 추가로 포함됩니다. NSH는 하나의 라이브러리로 두 종류의 기기에서 모두 실행되므로 두 묶음을 모두 제공하며, 컴포넌트는 실행되는 기기에 맞는 형태를 취합니다. 포인터에서는 조밀한 크기로 트리거 옆에 열리고, 터치에서는 터치 크기로 바텀 시트로 열립니다.
- 각 앱에는 모든 토큰과 컴포넌트를 한 화면에서 확인할 수 있는 디자인 프리뷰 화면이 포함되어 있습니다. 웹 앱들은 하나의 프리뷰를 공유합니다. 프리뷰는 `packages/ui-core`에 타입이 있는 데이터로 한 번만 정의되어 있고, 각 웹 라이브러리의 작은 렌더러가 이를 그립니다.

시스템 구조의 설계 배경과 최신 오픈소스 디자인 시스템에서 참고한 관례는 [디자인 시스템 문서](docs/design-system.md)(영문)에서 설명합니다.

xds는 두 가지 경로로 앱에 들어갑니다. 스캐폴딩으로 들어가거나, 기존 앱이 플랫폼의 레지스트리에서 설치해 쓰는 패키지로 들어갑니다. 릴리스마다 웹과 React Native 컴포넌트는 npm([웹 라이브러리](docs/web-library.md), [React Native 라이브러리](docs/react-native-library.md), 영문)에, Compose 컴포넌트는 Maven Central([Compose 라이브러리](docs/compose-library.md), 영문)에, GPUI 컴포넌트는 crates.io([GPUI 라이브러리](docs/gpui-library.md), 영문)에, Flutter 컴포넌트는 pub.dev([Flutter 라이브러리](docs/flutter-library.md), 영문)에 게시됩니다. [라이브러리로서의 xds](docs/library.md)(영문)는 모든 레지스트리에 대한 설계입니다. 패키지 이름, 커스터마이징 모델, 버전 정책, 작업 순서를 다룹니다. [A2UI 확장](docs/a2ui.md)(영문)은 에이전트가 그릴 수 있는 카탈로그로 쓴 컴포넌트 계약입니다. React 패키지 `@xds/a2ui-react`는 웹 라이브러리의 `preview` 확장으로 릴리스마다 npm에 함께 게시되며, A2UI 기본 카탈로그도 xds 컴포넌트로 그립니다. 앱에서 쓰는 방법은 [A2UI for React](docs/a2ui-react.md)(영문)에 있습니다.

## 이 저장소에서 작업하기

[mise](https://mise.jdx.dev)를 설치해 프로젝트에 고정된 버전의 Node, pnpm, Rust, Java를 구성합니다.

```sh
mise install
mise run check          # CI가 돌리는 것 전부
```

| 작업 | 명령어 |
| --- | --- |
| 웹 앱 실행 | `mise run //web:dev` 실행 후 `http://localhost:5173` 접속 |
| 웹 디자인 프리뷰 열기 | `http://localhost:5173/design` 접속 |
| Solid 웹 앱 실행 | `mise run //web-solid:dev` 실행 후 `http://localhost:5174` 접속 |
| Solid 디자인 프리뷰 열기 | `http://localhost:5174/design` 접속 |
| Vue 웹 앱 실행 | `mise run //web-vue:dev` 실행 후 `http://localhost:5175` 접속 |
| Vue 디자인 프리뷰 열기 | `http://localhost:5175/design` 접속 |
| Svelte 웹 앱 실행 | `mise run //web-svelte:dev` 실행 후 `http://localhost:5176` 접속 |
| Svelte 디자인 프리뷰 열기 | `http://localhost:5176/design` 접속 |
| GPUI 데스크톱 앱 실행 | `mise run //desktop:dev` |
| GPUI 디자인 프리뷰 열기 | `mise run //desktop:design` |
| NSH 앱을 이 컴퓨터의 데스크톱에서 실행 | `mise run //nsh:dev` |
| NSH 디자인 프리뷰 열기 | `mise run //nsh:design` |
| NSH 앱을 iOS 시뮬레이터 또는 Android에서 실행 | `mise run //nsh:ios`, `mise run //nsh:android` (`mise run //nsh:setup` 이후) |
| TSX로 작성한 NSH 앱을 이 컴퓨터의 데스크톱에서 실행 | `mise run //nsh-ts:dev` (`mise run //nsh-ts:setup` 이후) |
| TSX로 작성한 NSH 앱을 iOS 시뮬레이터 또는 Android에서 실행 | `mise run //nsh-ts:ios`, `mise run //nsh-ts:android` |
| React Native 앱 실행 | `mise run //mobile:ios` 또는 `mise run //mobile:android` |
| React Native 앱을 Expo SDK 기준으로 검사 | `mise run //mobile:check`, `mise run //mobile:bundle` |
| Flutter 모바일 앱 실행 | `mise run //flutter:ios`, `mise run //flutter:android` |
| Flutter 검사 및 라이트·다크 프리뷰 렌더링 | `mise run //flutter:check`, `mise run //flutter:render` |
| Compose 데스크톱 앱 실행 | `mise run //kotlin:desktop` |
| Compose 디자인 프리뷰 열기 | `mise run //kotlin:design` |
| Compose 앱을 Android에 설치 | `mise run //kotlin:android` |
| 토큰 파일 재생성 | `mise run tokens` |
| 테마 목록 확인 및 적용 | `mise run theme`, `mise run theme ocean` |
| 소스에서 CLI 실행 | `mise run xds -- list` |
| 문서 사이트 실행 | `mise run //docs:dev` 실행 후 `http://localhost:4321` 접속 |
| 전체 코드 포맷 | `mise run fmt` |

웹 컴포넌트 테스트는 Google Chrome에서 실행되므로 `mise run check`에는 Chrome이 설치되어 있어야 합니다. GPUI 데스크톱 앱은 macOS에서 빌드됩니다. Compose 앱을 빌드하려면 Android는 Android SDK, iOS는 Xcode가 필요합니다. 자세한 내용은 [kotlin/README.md](kotlin/README.md)(영문)를 참고하세요. 모바일 앱에서는 홈 화면의 버튼을 눌러 디자인 프리뷰를 열 수 있습니다.

명령줄의 타입 검사와 oxlint의 타입 인식 규칙은 `mise run check:js`에서 [tsrs](https://github.com/oxc-project/tsrs)로 실행됩니다. tsrs는 TypeScript 7.1을 Rust로 옮긴 실험판으로, 정확한 버전에 고정되어 있습니다. 에디터는 TypeScript 자체의 언어 서버를 그대로 쓰므로, 루트의 `typescript` 패키지를 쓰도록 지정하세요. tsrs도 이 버전에 맞춰집니다. tsrs는 TypeScript의 특정 커밋에서 빌드되므로 둘은 `pnpm-workspace.yaml`의 카탈로그에서 함께 올립니다. `typescript`를 올릴 때 `tsrs`도 같은 버전을 옮긴 릴리스로 바꾸세요(릴리스가 옮긴 버전은 `pnpm view tsrs@<릴리스> tsrs.typescriptVersion`으로 확인합니다). 둘이 다르면 `mise run check:js`가 실패합니다. Vue 패키지는 예외로, `.vue` 파일을 vue-tsc로 검사합니다. vue-tsc와 Vite의 `.vue` 컴파일러에 필요한 TypeScript 6 API를 TypeScript 7 검사기 위에 유지하는 [typescript-native-bridge](https://www.npmjs.com/package/typescript-native-bridge) 위에서 실행됩니다. Svelte 패키지는 svelte-check로 같은 TypeScript 7(카탈로그의 `@typescript/native` 별칭)을 써서 타입을 검사합니다. svelte-check는 아직 `.svelte` 파일을 TypeScript 6으로 읽기 때문에, `.pnpmfile.cjs`가 svelte-check에만 TypeScript 6을 줍니다.

`mise run check:js`는 React Native 앱도 Expo SDK 기준으로 검사합니다. `mise run //mobile:check`는 네이티브 패키지가 설치된 SDK가 기대하는 버전과 다르면 실패하고, `mise run //mobile:bundle`은 앱을 iOS와 Android용으로 번들합니다. 네이티브 패키지는 `apps/mobile`에서 `pnpm exec expo install`로 추가하세요. 다음 SDK로 옮기는 방법은 [CONTRIBUTING.md](CONTRIBUTING.md)(영문)에 있습니다.

## 디자인 수정하기

1. `design/tokens`의 토큰 JSON 파일을 수정하거나 `mise run theme <이름>`으로 테마를 변경합니다.
2. `mise run tokens`를 실행해 플랫폼별 파일을 다시 생성합니다. 토큰 형식이 잘못되었거나 색상 조합의 명암비가 기준치에 미달하면 빌드가 실패합니다.
3. 수정한 토큰 JSON 파일과 생성된 결과물을 함께 커밋합니다.

## 디렉터리 구조

```text
design/tokens/          원천
design/themes/          컬러 테마
design/icons/           아이콘 (SVG 파일)
tools/design-build/     토큰을 플랫폼 파일로 변환하고 대비를 검사
packages/tokens/        생성된 CSS와 TypeScript
packages/ui/            React 웹 컴포넌트
packages/ui-core/       웹 컴포넌트가 함께 쓰는 prop 타입, 클래스, CSS
packages/ui-solid/      Solid 웹 컴포넌트
packages/ui-vue/        Vue 웹 컴포넌트
packages/ui-svelte/     Svelte 웹 컴포넌트
packages/ui-native/     React Native 컴포넌트
crates/acme-tokens/     생성된 Rust
crates/acme-ui/         GPUI 컴포넌트
crates/acme-ui-nsh/     Native Shell (NSH) 컴포넌트 (데스크톱과 모바일 공용)
flutter/                Flutter 위젯과 Android·iOS 앱 (pub 워크스페이스)
kotlin/                 Compose 컴포넌트와 앱 (별도의 Gradle 빌드)
apps/web/               React 앱
apps/web-solid/         Solid 앱
apps/web-vue/           Vue 앱
apps/web-svelte/        Svelte 앱
apps/desktop/           GPUI 앱
apps/nsh/               NSH 앱 (크레이트 하나로 데스크톱, iOS, Android)
apps/nsh-ts/            TSX로 작성한 NSH 앱 (데스크톱, iOS, Android), 같은 컴포넌트 사용
apps/mobile/            Expo 앱
apps/docs/              문서 사이트 (프로젝트에는 복사되지 않음)
cli/                    xds 명령줄 도구
npm/                    @xds npm 패키지(CLI, 웹, React Native, A2UI) 빌드 및 배포 스크립트
install.sh              설치 스크립트
template.json           어떤 경로가 어느 클라이언트에 속하는지
```

## 확인한 범위

| | 상태 |
| --- | --- |
| 웹 | 헤드리스 Chrome에서 라이트·다크 모드로 React, Solid, Vue, Svelte 디자인 프리뷰를 확인하고, 모든 섹션과 열린 오버레이 각각의 스크린샷을 서로 비교. 네 라이브러리는 데이터로 한 번 정의된 같은 프리뷰를 같은 스타일시트로 그리고, 같은 Zag.js 상태 머신에서 동작을 가져옴 |
| GPUI 데스크톱 | macOS에서 앱 실행 및 라이트·다크 모드 프리뷰 확인 |
| NSH | 컴포넌트를 데스크톱과 iOS·Android 폰 환경에서 헤드리스로 테스트하고, Linux·Android·Windows·iOS 시뮬레이터용으로 컴파일. 앱은 macOS, iOS 시뮬레이터, Android 에뮬레이터에서 실행하고 라이트·다크 모드 프리뷰 확인. Windows, Linux, 실제 기기에서의 대화형 실행은 아직 진행하지 않음. [apps/nsh/README.md](apps/nsh/README.md) 참고 |
| NSH (TSX) | TSX가 받는 모든 prop과 이벤트를 계약과 대조. 앱을 타입 체크하고 데스크톱과 폰 환경에서 헤드리스로 누르고 입력하며 테스트. 앱은 macOS, iOS 시뮬레이터, Android 에뮬레이터에서 실행하고 라이트·다크 모드 프리뷰 확인. Windows, Linux, 실제 기기에서는 아직 실행하지 않음. [apps/nsh-ts/README.md](apps/nsh-ts/README.md) 참고 |
| React Native | iOS 시뮬레이터에서 라이트·다크 모드 및 바텀 시트 동작 확인. Android와 실제 기기는 아직 확인하지 않음 |
| Flutter | Linux 위젯 골든 이미지 비교, Android APK 및 서명 없는 iOS 시뮬레이터 앱 빌드. [Flutter 작업 안내](flutter/README.md) |
| Compose | 데스크톱, Android 에뮬레이터, iOS 시뮬레이터에서 확인. 자세한 내용은 [kotlin/README.md](kotlin/README.md) 참고 |
| `xds` | `web-solid`, `web-vue`, `web-svelte`를 뺀 네 클라이언트를 하나씩 선택한 프로젝트와 그 넷을 모두 선택한 프로젝트를 생성해 macOS에서 각각의 `mise run check` 통과 확인. `web-solid`만, `web-vue`만, `web-svelte`만 선택한 프로젝트와 웹 클라이언트 둘에서 넷까지를 함께 선택한 프로젝트는 설치, `check:js`, 웹 빌드 통과 확인. Linux·Windows 바이너리 및 릴리스 워크플로는 아직 실행하지 않음 |
| 접근성 | 명암비는 빌드 시 자동 검증. 웹의 인터랙티브 컴포넌트는 키보드·포커스·ARIA 동작을 헤드리스 Chrome에서 테스트하며, React, Solid, Vue, Svelte 라이브러리가 같은 검사를 통과함. 스크린 리더 테스트는 어느 클라이언트에서도 진행하지 않음 |

## 라이선스

[MIT](LICENSE)
