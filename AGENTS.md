# Sleepify（睡了么）开发指南

本文档面向在本仓库工作的编程代理，说明项目结构、分层约束、验证门禁与安全红线。

## 1. 项目概览与技术栈

- **框架**：Next.js 16（App Router + Turbopack）、React 19、TypeScript 7
- **UI**：MDUI v2 与 Web Components，全局状态位于 `src/components/UserStateProvider.tsx`
- **服务端数据与加密**：Node.js 内置 `node:sqlite`、`node-cron`（时区固定 `Asia/Shanghai`）、`@noble/curves`（ECC 登录载荷加解密）
- **包管理与工具链**：`pnpm`、`oxlint`、`oxfmt`

## 2. 常用命令与验证门禁

```bash
pnpm dev        # 本地开发服务器（next dev）
pnpm lint       # 代码检查（oxlint）
pnpm fmt        # 格式检查（oxfmt --check .）
pnpm fmt:fix    # 自动格式化（oxfmt --write .）
pnpm build      # 生产构建与 TypeScript 类型检查（next build）
```

`.github/workflows/build.yml` 在每次提交/PR 上依次执行 `pnpm install --frozen-lockfile`、`pnpm lint`、`pnpm fmt`、`pnpm build`。修改代码后交付前必须确保 `pnpm lint`、`pnpm fmt` 和 `pnpm build` 全部通过。

## 3. 目录结构与分层规范

```text
src/
  app/
    v1/              # HTTP API 路由层（保持薄：鉴权、解析入参、调用服务/上游、返回标准响应）
    **/page.tsx      # 前端页面
  components/        # 客户端组件与 Provider
  lib/
    errors.ts        # 前后端共享的 ErrorCode、ERROR_MESSAGES、AppError（严禁引入服务端/Node 依赖）
    services/        # 领域业务逻辑与规则校验（API 与 cron 共用，如 src/lib/services/sleep.ts）
    server/          # 服务端基础设施：api.ts（响应与 handleRoute）、auth.ts（Cookie 与 withAuth）、upstream.ts
    db/index.ts      # SQLite 连接与表初始化（模块导入即建库建表与生成 ECC 密钥对）
    cron/            # 定时任务调度（index.ts 注册 cron，punch.ts 执行并发控制并调用 services/）
    crypto/          # ECC 密钥生成与加解密
    request/         # 前端 fetch 封装（requestApi，依赖 src/lib/errors.ts）
  types/             # 纯 TypeScript 类型定义（api、user、sleep、points、upstream、pkg）
  utils/request.ts   # 通用轻量 HTTP 客户端与 HttpError
  proxy.ts           # 页面路由登录态跳转中间件（放行 /v1/*，其余检查 token Cookie）
instrumentation.ts   # Node 运行时启动钩子，触发 initCron()
```

### 分层原则
1. **`src/app/v1/**` 保持薄**：不在路由文件内重复编写业务规则、配置校验或长段状态映射；可复用的领域逻辑与校验抽入 `src/lib/services/`。
2. **`src/lib/errors.ts` 保持纯端无关**：该文件被 `'use client'` 组件导入，严禁导入 `@/lib/db`、`next/server` 或任何 Node 内置模块。
3. **避免服务端循环依赖**：依赖方向保持 `errors.ts -> upstream.ts -> server/api.ts -> server/auth.ts`。
4. **类型归位**：API 对外契约类型与上游响应类型分别放在 `src/types/` 对应文件中，避免在路由或组件中散落重复类型声明。

## 4. API 契约、鉴权与兼容性约束

- **统一响应信封**：除 `/v1/pkg/url`（302 重定向）外，所有 `/v1/*` 接口统一返回 `{ code, message, data }`：
  - 成功：`success(data)` -> `code: ErrorCode.OK`（`0`）、`message: ''`
  - 失败：`fail(code, message?, status?)` -> `data: {}`，默认使用 `ERROR_MESSAGES[code]`
- **错误码集中管理**：新增或修改业务错误码时统一维护在 `src/lib/errors.ts` 的 `ErrorCode` 与 `ERROR_MESSAGES`，禁止在路由或组件中硬编码数字错误码。

  | 错误码 | 常量名（`ErrorCode`） | 默认 `message` | HTTP 状态码 | 说明 / 典型场景 |
  | --- | --- | --- | --- | --- |
  | `0` | `OK` | `''` | `200` | 请求成功 |
  | `1000` | `BAD_REQUEST` | `请求内容错误` | `200` | 请求体/JSON 非法、ECC 解密失败、不支持的方法（如 `GET /v1/sign/in`、`GET /v1/sign/out`） |
  | `1001` | `UNAUTHENTICATED` | `未检测到登录状态` | `200` | 缺少 `token` Cookie；前端视为鉴权错误，触发登出跳转 `/sign` |
  | `1002` | `INVALID_TOKEN` | `登录状态无效` | `200` | 本地无活跃会话或上游返回 401 令牌无效；前端提示失效并触发登出跳转 `/sign` |
  | `1005` | `INVALID_PAYLOAD` | `请求的内容不符合要求` | `200` | 自动睡眠配置校验不通过（`POST /v1/sleep/config`） |
  | `1011` | `CHALLENGE_IN_PROGRESS` | `挑战正在进行中` | `200` | 重复参与正在进行的挑战（`POST /v1/points/challenges/[id]`） |
  | `1012` | `CHALLENGE_EXPIRED` | `挑战已截止` | `200` | 参与已截止的挑战（`POST /v1/points/challenges/[id]`） |
  | `2001` | `LOGIN_FAILED` | `登录失败，用户名或密码错误` | `200` | 上游登录校验失败（`POST /v1/sign/in`） |
  | `2002` | `SLEEP_IN_PROGRESS` | `已有进行中的睡眠记录` | `200` | 重复发起睡眠打卡（`POST`/`GET /v1/sleep/start`） |
  | `2003` | `STUDENT_NOT_FOUND` | `未找到学生信息` | `200` | 上游学生信息 404（`GET /v1/info`） |
  | `2004` | `CHALLENGE_NOT_FOUND` | `未找到挑战信息` | `200` | 上游挑战详情 404（`GET /v1/points/challenges/[id]`） |
  | `5000` | `INTERNAL_ERROR` | `服务器内部错误` | `500`（特例：`200`） | 未知异常或上游异常；`/v1/sign/in` 与 `/v1/sign/key` 缺少 ECC 密钥时返回 HTTP `200` 与 `服务器未初始化` |

- **路由包装与鉴权**：
  - 需要登录态的常规接口统一使用 `withAuth`（查询 SQLite 中的活跃用户并注入 `{ user, token }`），内部通过 `handleRoute` 自动将 `AppError`、`isInvalidTokenError` 与未知异常映射为标准响应。
  - 公开接口或自定义错误处理路由使用 `handleRoute`（或显式返回 `success`/`fail`）。
  - **特殊例外 `/v1/sign/out`**：不得改为 `withAuth`；无论无 token、上游返回无效 token 还是上游/网络异常，**所有分支都必须调用 `clearAuthCookies(...)`**，防止前端退出登录陷入死循环。
  - **保留 `GET /v1/sleep/start`**：`/v1/sleep/start` 同时导出 `POST` 与 `GET`，`GET` 必须保留以兼容 Android 客户端。
  - **Android 发版接口 `/v1/pkg/*`**：读取根目录 `android-pkg.json`（该文件已被 `.gitignore` 忽略，不属于代码变更）。

## 5. 编码风格、定时任务与安全红线

- **代码格式**（`.oxfmtrc.json`）：4 空格缩进、单引号、无分号、ES5 尾逗号、行宽 100。
- **定时任务孤立容错**：`src/lib/cron/punch.ts` 在同一分钟内并发处理多用户，单用户的配置异常（使用 `parseStoredAutoSleepConfigOrNull`）或上游报错必须仅跳过该用户并记录日志，不得抛出未捕获异常中断同批其他用户的打卡。
- **安全与隐私红线**：
  - 本项目依赖环境变量 `UPSTREAM_API_URL`（可通过 `.env` 配置）。严禁在代码、日志、注释、文档或提交内容中硬编码或泄露真实上游 API 地址、原始样本、用户 token/Cookie、ECC 私钥、`.env*` 或 `data/sleepify.db`。
  - `.gitignore` 已忽略 `.env*`、`/data`、`android-pkg.json`，切勿强行提交这些运行时/本地文件。
- **提交信息**：如果用户未指明，不要帮用户提交 Git commit。如果用户指示同意，需沿用仓库现有约定（如 `feat: ...`、`fix: ...`、`refactor: ...`、`chore: ...` + 简明中文描述）。
