# qtranslate-fix

QTranslate 6.x 翻译服务修复包 —— 修复 **Google / 百度 / 有道** 三条失效渠道。

> QTranslate 作者已停止维护，官方 Services 里的接口早已失效。本仓库提供可直接替换的 `Service.js`，
> 以及一份完整的修复说明（含每个接口为何失效、如何重新实现）。

## 当前状态（2026-12-07 实测）

| 渠道 | 状态 | 说明 |
|---|---|---|
| Google | ✅ 可用 | 需要能访问 Google（WinHTTP 走代理，见 [第四节](#1-google-翻译)） |
| youdao | ✅ 可用 | 默认 `YD_MODE="auto"`，中英走移动端返回真实译文 |
| 百度 | ⚠️ 需自备密钥 | 接口本身可用，但必须在 `Services\Baidu\Service.js` 顶部填 APPID / 密钥 |

> 实测记录（`hello world`）：Google → `你好世界`，youdao（mobile 通道）→ `你好世界`；
> 中译英 `今天天气不错，我们去公园散步吧。` → `The weather is nice today. Let's go for a walk in the park.`

---

## 目录

- [一、问题背景](#一问题背景)
- [二、修复总览](#二修复总览)
- [三、快速开始](#三快速开始)
- [四、各渠道修复详解](#四各渠道修复详解)
  - [1. Google 翻译](#1-google-翻译)
  - [2. 有道翻译](#2-有道翻译)
  - [3. 百度翻译](#3-百度翻译)
- [五、验证方法](#五验证方法)
- [六、回滚](#六回滚)
- [七、已知限制](#七已知限制)

---

## 一、问题背景

QTranslate 6.10 的 `Service.js` 用一套极简的 **JScript(ES3)** 脚本描述"如何构造请求、如何解析响应"，
真正的 HTTP 请求由宿主（QTranslate.exe，走 **WinHTTP**）发出。

因此它同时受两件事影响：

1. **接口本身变了**（URL 路径、签名算法、响应加密、风控策略）
2. **宿主的网络栈**（WinHTTP 的代理设置与 IE 代理是两套东西）

本次修复同时处理了这两层问题。

---

## 二、修复总览

| 渠道 | 原状态 | 根因 | 修复方式 |
|---|---|---|---|
| **Google** | 报 `<Error>` / 未返回数据（发送数据超时） | ① 旧 `Service.js` 依赖 `tk` 签名（已无用）<br>② 宿主走 WinHTTP 默认代理 = **直连**，国内直连 translate.google.com 必然超时（错误码 12002） | 重写为 `client=gtx` 免签名接口 + 长文本自动转 POST；**并在文档中说明必须让 QTranslate 走代理** |
| **有道** | 接口 404 / 无响应 | `fanyi.youdao.com/translate` 已下线；新接口 `dict.youdao.com/webtranslate` 需要 **MD5 签名** + **AES-128-CBC 响应解密** | 在 ES3 环境内**纯 JS 重新实现 MD5、AES-128-CBC 解密、Base64URL 解码**；并做双通道（webtranslate / 移动端）自动路由 |
| **百度** | `errno 1022 访问出现异常` | 网页版免费接口已全面启用 **Acs-Token 风控**（需执行 226KB 混淆风控 SDK，依赖 Canvas/WebGL 指纹），在 QTranslate 的脚本宿主内**无法复现** | 改用**百度翻译开放平台官方接口**（`fanyi-api.baidu.com`），免费额度 5 万字符/月；签名用纯 JS MD5 实现，并在未配置时给出清晰中文提示 |

---

## 三、快速开始

### 方式 A：一键安装脚本（推荐）

```powershell
# 在仓库根目录执行
.\install.ps1

# 或者手动指定 QTranslate 安装目录
.\install.ps1 -QTranslatePath 'D:\Program Files D\QTranslate'
```

脚本会：

1. 自动探测 QTranslate 安装目录（找不到时用 `-QTranslatePath` 指定）
2. 关闭正在运行的 QTranslate
3. 把原 `Service.js` / `Service.ico` 备份到 `Services_backup_<时间戳>\`
4. 覆盖安装三个渠道的 `Service.js`

> 如果系统禁止运行脚本，先执行：
> `Set-ExecutionPolicy -Scope Process Bypass`

### 方式 B：手动安装

把本仓库 `Services\` 下的三个目录，整个覆盖到 QTranslate 安装目录的 `Services\` 下：

```
QTranslate\Services\Google Translate\Service.js
QTranslate\Services\Baidu\Service.js
QTranslate\Services\youdao\Service.js
```

然后重启 QTranslate。

### 方式 C：只取单个渠道

三个渠道互相独立，只复制你需要的那一个目录即可。

---

## 四、各渠道修复详解

### 1. Google 翻译

**原实现的问题**

旧文件使用 `/translate_a/single?client=gtx&...&tk=<计算值>`，其中 `tk` 由
`Options.GoogleTkk`（默认 `"0.0"`）推导。这个 `tk` 早就没有意义了 —— 实测无论传不传、
传什么都不影响结果。真正的问题是**网络**：

> QTranslate 通过 **WinHTTP** 发请求。而 WinHTTP 的"默认代理"读取的是
> `netsh winhttp show proxy`（机器级），**不是** IE 的代理设置。
> 如果 Clash/v2ray 只开了"系统代理"（写的是 IE 设置），WinHTTP 依然是**直连**，
> 于是访问 translate.google.com 直接超时 → 界面报"未返回数据（发送数据超时）"。

**修复内容**

- 去掉无意义的 `tk` 计算
- 使用 `client=gtx`（浏览器扩展同款，免签名）
- URL 超过 1800 字符自动改 POST（避免长文本 414）
- 保留词典（`dt=bd`）、语言检测（`dt=ld`）、朗读（`translate_tts`）能力

**⚠️ 必须让 QTranslate 走代理**

因为是 WinHTTP，请二选一：

```powershell
# 方案 1（推荐，管理员）：让 WinHTTP 跟随 IE 代理
netsh winhttp import proxy source=ie

# 方案 2：直接写 WinHTTP 代理
netsh winhttp set proxy 127.0.0.1:7897
```

或打开 **QTranslate → 选项 → 连接 → 手动代理配置**，填 `HTTP` + `127.0.0.1` + `7897`。

> 验证是否生效：`netsh winhttp show proxy` 应显示 `127.0.0.1:7897`，
> 而不是 `Direct access (no proxy server)`。

### 2. 有道翻译

**原实现的问题**

旧接口 `https://fanyi.youdao.com/translate` 已下线（返回 SPA 的 HTML 页面）。

**新接口的两道坎**

新接口 `POST https://dict.youdao.com/webtranslate`：

1. **请求签名**
   ```
   sign = MD5("client=fanyideskweb&mysticTime=<毫秒时间戳>&product=webfanyi&key=fsdsogkndfokasodnaso")
   ```
2. **响应加密**：返回 Base64URL 的 **AES-128-CBC** 密文
   - `key = MD5("ydsecret://query/key/B*RGygVywfNBwpmBaZg*WT7SIOUP2T0C9WHMZN39j^DAdaZhAnxvGcCY6VYFwnHl")`
   - `iv  = MD5("ydsecret://query/iv/C@lZe2YzHtZ2CYgaXKSVfsb7Y4QWHjITPPQofnBizTxdhIrH75VrMPKJU2B7npM6k")`
   - 注意：服务端会把**明文首块打乱**，解密后需要按已知 JSON 结构还原

而 QTranslate 的脚本宿主是 **ES3**，没有 `crypto`、没有 `Buffer`、没有 `atob`。

**修复内容**

在 `Services\youdao\Service.js` 里**纯 JS 实现了三个密码学原语**（全部 ES3 语法，无任何依赖）：

| 原语 | 说明 |
|---|---|
| `md5Hex()` | 完整 MD5（含 UTF-8 编码、UTF-16 代理对处理），与 Node `crypto` 逐项比对通过 |
| `ydAesCbcDecrypt()` | AES-128-CBC 解密：S 盒 / 逆 S 盒 / 密钥扩展 / InvShiftRows / InvSubBytes / InvMixColumns 全手写 |
| `ydBase64Bytes()` | Base64URL 解码（`-`→`+`、`_`→`/`、补 `=`） |

**双通道自动路由（`YD_MODE`）**

有道部分出口 IP 会被投喂"假语料"（译文与原文完全无关），因此做了三种模式：

| 值 | 行为 |
|---|---|
| `"auto"`（默认） | 任意语言→中文、中文→英文 走 `m.youdao.com` 移动端（译文真实）；其他语种走 webtranslate |
| `"mobile"` | 强制移动端接口（真实，但仅中英，原文上限约 900 字符） |
| `"web"` | 强制 webtranslate（全语种、长文本；但若译文跑题说明该出口被风控） |

在 `Service.js` 顶部改一个常量即可切换。

### 3. 百度翻译

**为什么百度这次没法"直接修"**

百度网页版免费接口（`/transapi`、`/v2transapi`、`/ait/text/translate`）现在**全部**需要
`Acs-Token` 请求头。该 token 由 `https://dlswbr.baidu.com/heicha/mm/2060/acs-2060.js`
（**226 KB 混淆风控 SDK**）在浏览器里动态生成，依赖：

- `window` / `document` / `navigator`
- Canvas / WebGL 指纹
- 定时器与 Promise 链

QTranslate 的 JScript 宿主连 `window` 都没有，**不可能跑起来**。实测所有绕过路径：

| 尝试 | 结果 |
|---|---|
| 完整浏览器请求头 + 预热 Cookie | `1022` / `995` |
| 移动端 UA（iPhone / 百度App / 微信） | 页面为空或 `1022` |
| 从页面抓 token / gtk | 新版 SPA 已不下发 |
| `/langdetect`、`/sug` | 可用，但**不是翻译接口** |
| 直连 / 走代理 | 同样被拦 |

**修复内容**

改用**百度翻译开放平台**官方接口，这是目前唯一稳定、免费、可程序化调用的入口：

```
POST https://fanyi-api.baidu.com/api/trans/vip/translate
     q=<原文>&from=<源>&to=<目标>&appid=<APPID>&salt=<随机>&sign=<MD5(appid+q+salt+密钥)>
```

### 📌 你需要做的一件事（仅百度）

打开 `Services\Baidu\Service.js`，把顶部两行改成你自己的值：

```javascript
var BAIDU_APPID  = "";   // 例：20240101000000000
var BAIDU_SECRET = "";   // 例：AbCdEfGhIjKlMnOpQrStUvWxYz012345
```

申请（免费，个人版 **5 万字符/月**，约 3 分钟）：

1. 打开 <https://fanyi-api.baidu.com/> 注册并登录
2. **管理控制台 → 开发者信息 → 实名认证**（个人即可）
3. **总览 → 翻译开放平台 → 创建应用**，拿到 **APP ID** 和 **密钥**
4. 填进上面两行，保存，重启 QTranslate

未填时不会崩溃，只会显示友好提示：

```
百度翻译密钥无效或未配置（52003）。
请检查 Services\Baidu\Service.js 顶部的 BAIDU_APPID / BAIDU_SECRET。
```

---

## 五、验证方法

安装后打开 QTranslate，底部服务栏依次切换，输入 `hello world` 点翻译：

| 服务 | 期望结果 |
|---|---|
| Google | `你好世界` |
| 百度 | `你好世界`（需已配置密钥） |
| youdao | `你好世界` |

反向测试（中译英）：`今天天气不错，我们去公园散步吧。`
→ `The weather is nice today. Let's go for a walk in the park.`

如果 Google 仍报"发送数据超时"，99% 是 [WinHTTP 没走代理](#1-google-翻译)，先跑：

```powershell
netsh winhttp show proxy
```

如果返回 `429 Too Many Requests`，是 Google 对该**出口 IP** 的临时限流（不是脚本问题）：
换个节点 / 等几分钟再试即可；同一时刻用 `curl` 请求往往仍返回 200，
说明是请求特征被区分对待，详见 [TECHNICAL.md](TECHNICAL.md#1-google真正的坑是-winhttp-代理)。

---

## 六、回滚

`install.ps1` 会在 QTranslate 目录生成 `Services_backup_<时间戳>`，内含原三个渠道的
`Service.js` 与 `Service.ico`。把它们覆盖回 `Services\` 对应目录即可。

---

## 七、已知限制

- **Google**：必须能访问 Google（代理）。国内直连无解。
- **百度**：需要自备开放平台 APPID/密钥（免费额度足够个人使用）。
- **有道**：`mobile` 通道仅支持中英互译且原文上限约 900 字符；`web` 通道全语种但部分出口 IP 会返回假语料。
- **脚本宿主**：所有代码限定 ES3 语法（`var` / 函数声明 / 无箭头函数 / 无模板字符串），以兼容 QTranslate 的 JScript 引擎。

---

## 致谢

- 原始思路参考：[linpure/qtranslate-services](https://gitee.com/linpure/qtranslate-services)
- QTranslate by QuestSoft（已停止维护）

## License

MIT
