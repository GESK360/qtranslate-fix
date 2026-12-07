# 技术细节

本文件记录三个渠道修复过程中**实测得到**的关键结论，方便后来者排查同类问题。

---

## 0. 环境与前提

| 项目 | 值 |
|---|---|
| QTranslate | 6.10.0（文件日期 2022-02-09） |
| 脚本宿主 | JScript（ES3），无 DOM / 无 crypto / 无 Buffer / 无 atob |
| HTTP 栈 | **WinHTTP**（`QTranslate.exe` 导入表含 `winhttp.dll`） |
| 测试环境 | Windows 11，Clash Verge 系统代理 `127.0.0.1:7897` |

> QTranslate 的 `Service.js` 本身**不发请求**，只返回 `RequestData`（method / uri / data / headers / codepage），
> 由宿主代为发送并回调 `serviceXxxResponse`。

---

## 1. Google：真正的坑是 WinHTTP 代理

### 症状

界面显示：`Google <Error>` + `未返回数据（发送数据超时）。`

### 排查

```powershell
netsh winhttp show proxy
# → Direct access (no proxy server).     ← 关键

Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' |
  Select-Object ProxyEnable, ProxyServer
# → ProxyEnable = 1 ; ProxyServer = 127.0.0.1:7897   ← IE 设置是正常的

# WinHTTP 实际读到的 IE 配置
[WinHttp]::WinHttpGetIEProxyConfigForCurrentUser()
# → Proxy = 127.0.0.1:7897
```

三种 `WinHttpOpen` 模式的实测结果（同一个 URL）：

| accessType | 含义 | 结果 |
|---|---|---|
| `0` | `DEFAULT_PROXY` | `SEND_FAIL 12002`（ERROR_WINHTTP_TIMEOUT） |
| `1` | `NO_PROXY` | `SEND_FAIL 12002` |
| `3` | `NAMED_PROXY "127.0.0.1:7897"` | **200 OK** |

### 结论

`WINHTTP_ACCESS_TYPE_DEFAULT_PROXY` 读取的是 **机器级 WinHTTP 代理**
（`netsh winhttp`），而 Clash 的"系统代理"只写 **IE 设置**。
两者不通，于是 WinHTTP 直连 → 被墙 → 12002 超时。

### 修复

- Service.js 层：换成 `client=gtx` 免签名接口（`tk` 实测完全无效，传不传都是 200）
- 系统层（**用户必须做**）：

```powershell
netsh winhttp import proxy source=ie
# 或
netsh winhttp set proxy 127.0.0.1:7897
```

### 对照实验

| 客户端 | 走代理 | 结果 |
|---|---|---|
| `curl`（HTTPS_PROXY 环境变量） | 是 | 200，0.5s |
| `.NET HttpClient` / `Invoke-WebRequest` | IE 设置 | 200 |
| `WinHTTP` named proxy | 是 | 200 |
| `WinHTTP` default proxy | 否（直连） | 12002 |
| 任意客户端直连 | 否 | 超时 |

> 另：批量压测时 `Invoke-WebRequest` 曾返回 `429 Too Many Requests`（空 body），
> 而同一时刻 `curl` 返回 200 —— 说明 Google 对请求特征（TLS/头序）有区分，
> 但 WinHTTP 的 `client=gtx` 请求实测稳定。

---

## 2. 有道：ES3 里手写 MD5 + AES

### 接口现状

| 接口 | 状态 |
|---|---|
| `fanyi.youdao.com/translate?&doctype=json`（旧） | ❌ 返回 SPA 的 HTML |
| `dict.youdao.com/webtranslate`（新，主用） | ✅ 需签名 + AES 解密 |
| `m.youdao.com/translate`（移动端） | ✅ 明文 HTML，但仅中英、上限约 900 字符 |
| `aidemo.youdao.com/trans` | ⚠️ 语种对受限，长文本报 102 |

### 请求签名

```js
sign = MD5("client=fanyideskweb&mysticTime=<ms>&product=webfanyi&key=fsdsogkndfokasodnaso")
```

body 需要：`i, from, to, domain=0, dictResult=true, keyid=webfanyi, sign, client, product,
appVersion=12.0.0, vendor=web, pointParam, mysticTime, keyfrom=fanyi.web, mid, screen, model,
network, abtest, yduuid`

> 缺 `Content-Type: application/x-www-form-urlencoded` 会直接返回
> `500 {"code":1,"msg":"request error"}`。

### 响应解密

```
密文 = Base64URL(response)
key  = MD5("ydsecret://query/key/B*RGygVywfNBwpmBaZg*WT7SIOUP2T0C9WHMZN39j^DAdaZhAnxvGcCY6VYFwnHl")
iv   = MD5("ydsecret://query/iv/C@lZe2YzHtZ2CYgaXKSVfsb7Y4QWHjITPPQofnBizTxdhIrH75VrMPKJU2B7npM6k")
明文 = AES-128-CBC-Decrypt(密文, key, iv)
```

**坑：** 服务端会把明文**首块打乱**。解密后开头 16 字节是噪声，真实 JSON 从
`lateResult"` 处开始。还原方式：

```js
var i = text.indexOf('lateResult"');
if (i > 0) text = '{"trans' + text.slice(i);   // 拼回 {"translateResult":...
var last = text.lastIndexOf("}");
if (last > 0) text = text.slice(0, last + 1);  // 去掉 PKCS#7 填充残留
```

### ES3 实现要点

| 原语 | 注意点 |
|---|---|
| MD5 | 必须按 UTF-8 取字节；`charCodeAt` 遇到代理对（emoji）要合并成 4 字节 |
| Base64URL | `-`→`+`、`_`→`/`、补齐 `=`；**先替换再过滤非法字符**，否则 `-`/`_` 会被丢弃导致错位 |
| AES-CBC | 状态按列主序 `s[col*4+row]`；`InvShiftRows` 是 `s[c*4+r] = t[((c-r+4)%4)*4+r]` |

> ⚠️ 我在实现时踩过两个坑，最终都修掉了：
> 1. Base64URL 的 `-`/`_` 被正则 `[^A-Za-z0-9+/=]` 直接删掉 → 数据错位
> 2. AES 的 `InvShiftRows` 写成了行列颠倒 → 解出乱码

### 假语料问题

部分网络出口 IP 会被有道投喂**与原文无关的译文**（例如 `hello world` →
"这寿司卷简简单单，但我很喜欢。"）。`m.youdao.com` 则返回真实译文。
故设计了 `YD_MODE` 三档自动路由。

---

## 3. 百度：Acs-Token 是死路，只能走开放平台

### 已失效/被封的接口

| 接口 | 返回 |
|---|---|
| `/v2transapi` | `errno 1022`（直连）/ `995`（走代理） |
| `/transapi` | `1022` |
| `/ait/text/translate` | `995 request is not authorized` |
| `/basetrans` | 空响应 |
| `/langdetect` | ✅ 可用（不校验 token） |
| `/sug` | ✅ 可用，但只是词条词典 |

### 为什么绕不过去

新版接口要求在请求头带 `Acs-Token`，由
`https://dlswbr.baidu.com/heicha/mm/2060/acs-2060.js`（**226 KB 混淆代码**）
在浏览器里生成，路径是：

```
window["paris_2060"].getAcsInstance(cb) → instance.getSign(cb) → Acs-Token
```

它依赖 `window` / `document` / `navigator` / Canvas / WebGL 指纹 / 定时器。
QTranslate 的 JScript 宿主连 `window` 都没有 —— **物理上无法复现**。

其他试过且失败的路：

- 完整现代浏览器请求头（`sec-ch-ua` / `Sec-Fetch-*`）+ Cookie 预热 → 仍 `1022`
- 移动端 UA（iPhone / baiduboxapp / 微信）→ 页面为空
- 从首页 HTML 正则抓 `token` / `gtk` → 新版 SPA 已不下发
- 百度搜索翻译卡片 → 仅单词有效，整句返回空
- `netsh winhttp` 代理切换 → 错误码从 `1022` 变 `995`，依旧拦截

### 修复

改用官方开放平台：

```
POST https://fanyi-api.baidu.com/api/trans/vip/translate
q=<原文>&from=<源>&to=<目标>&appid=<APPID>&salt=<随机>&sign=<MD5(appid+q+salt+密钥)>
```

- 免费额度：个人版 **5 万字符/月**
- `from=auto` 自动检测
- 多行文本用 `\n` 分隔，返回多条 `trans_result`
- 未配置时返回中文提示而非崩溃

### 常见错误码

| code | 含义 |
|---|---|
| 52003 | 未授权用户 / APPID 无效 |
| 54001 | 签名错误 |
| 54003 | 访问频率受限 |

---

## 4. 通用排查清单

1. **先看网络层**：`netsh winhttp show proxy` —— QTranslate 走 WinHTTP，不是 IE。
2. **分清是宿主问题还是脚本问题**：同一 URL 用 `curl` 通、QTranslate 不通 → 宿主/代理问题。
3. **抓 QTranslate 实际发什么**：`Get-NetTCPConnection -OwningProcess <pid>` 看它连的是代理还是直连。
4. **改完 Service.js 必须重启 QTranslate**（服务列表在启动时扫描）。
5. **语法必须是 ES3**：`var`、函数声明、无箭头函数、无模板字符串、无 `let/const`。
   可用 `cscript` + `new Function(code)` 提前校验，避免加载即失败。
