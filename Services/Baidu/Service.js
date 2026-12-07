// Baidu (百度翻译) service for QTranslate 6.x
// ============================================================================
// 【重要】百度网页版免费接口（fanyi.baidu.com/transapi、/v2transapi）已全面启用
// Acs-Token 风控校验（需执行 226KB 混淆风控 SDK），在 QTranslate 的脚本宿主内
// 无法复现，因此本服务改用【百度翻译开放平台】官方接口：
//   https://fanyi-api.baidu.com/api/trans/vip/translate
//
// 申请（免费，个人版 5 万字符/月）：
//   1. 打开 https://fanyi-api.baidu.com/  注册并登录
//   2. 进入「管理控制台」→「开发者信息」→ 实名认证（个人即可）
//   3. 「总览」→「翻译开放平台」→ 创建应用，得到 APP ID 和 密钥
//   4. 把下面两行常量改成你自己的值，保存本文件，重启 QTranslate
// ============================================================================
var BAIDU_APPID = "";        // 例：20240101000000000
var BAIDU_SECRET = "";       // 例：AbCdEfGhIjKlMnOpQrStUvWxYz012345

function serviceHeader() {
  return new ServiceHeader(
    28,
    "Baidu",
    "Baidu Translate is a free online translation service." +
      Const.NL2 +
      serviceHost() +
      Const.NL2 +
      "\u00a9 2024 Baidu",
    Capability.TRANSLATE | Capability.DETECT_LANGUAGE
  );
}
function serviceHost(b, d, e) {
  return "https://fanyi-api.baidu.com";
}
function serviceLink(b, d, e) {
  var g = serviceHost();
  b &&
    ((d = isLanguage(d) ? codeFromLanguage(d) : "auto"),
    (e = isLanguage(e) ? codeFromLanguage(e) : "auto"),
    (g += format("/#/{0}/{1}/{2}", d, e, encodeGetParam(b))));
  return g;
}
SupportedLanguages = [
  -1,
  -1,
  -1,
  -1,
  -1,
  "ara",
  -1,
  -1,
  -1,
  "bul",
  -1,
  "zh",
  "cht",
  -1,
  "cs",
  "dan",
  "nl",
  "en",
  "est",
  "fin",
  -1,
  "fra",
  -1,
  "de",
  "el",
  -1,
  -1,
  -1,
  "hu",
  -1,
  -1,
  "it",
  -1,
  "jp",
  -1,
  "kor",
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  "pl",
  "pt",
  "rom",
  "ru",
  -1,
  -1,
  "slo",
  "spa",
  -1,
  "swe",
  "th",
  -1,
  -1,
  -1,
  "vie",
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
];
function md5Hex(str) {
  function add32(x, y) {
    var l = (x & 0xffff) + (y & 0xffff);
    var m = (x >> 16) + (y >> 16) + (l >> 16);
    return (m << 16) | (l & 0xffff);
  }
  function rol(n, c) { return (n << c) | (n >>> (32 - c)); }
  function cmn(q, a, b, x, s, t) { return add32(rol(add32(add32(a, q), add32(x, t)), s), b); }
  function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
  function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
  function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
  function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }
  var bytes = utf8Bytes(str), n = bytes.length, x = [], i;
  for (i = 0; i < n; i++) x[i >> 2] = (x[i >> 2] || 0) | (bytes[i] << ((i % 4) * 8));
  x[n >> 2] = (x[n >> 2] || 0) | (0x80 << ((n % 4) * 8));
  var len = n * 8;
  var pos = (((n + 8) >>> 6) << 4) + 14;
  x[pos] = len & 0xffffffff;
  x[pos + 1] = Math.floor(len / 4294967296);
  var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
  for (i = 0; i < x.length; i += 16) {
    var oa = a, ob = b, oc = c, od = d;
    a = ff(a, b, c, d, x[i] | 0, 7, -680876936);
    d = ff(d, a, b, c, x[i + 1] | 0, 12, -389564586);
    c = ff(c, d, a, b, x[i + 2] | 0, 17, 606105819);
    b = ff(b, c, d, a, x[i + 3] | 0, 22, -1044525330);
    a = ff(a, b, c, d, x[i + 4] | 0, 7, -176418897);
    d = ff(d, a, b, c, x[i + 5] | 0, 12, 1200080426);
    c = ff(c, d, a, b, x[i + 6] | 0, 17, -1473231341);
    b = ff(b, c, d, a, x[i + 7] | 0, 22, -45705983);
    a = ff(a, b, c, d, x[i + 8] | 0, 7, 1770035416);
    d = ff(d, a, b, c, x[i + 9] | 0, 12, -1958414417);
    c = ff(c, d, a, b, x[i + 10] | 0, 17, -42063);
    b = ff(b, c, d, a, x[i + 11] | 0, 22, -1990404162);
    a = ff(a, b, c, d, x[i + 12] | 0, 7, 1804603682);
    d = ff(d, a, b, c, x[i + 13] | 0, 12, -40341101);
    c = ff(c, d, a, b, x[i + 14] | 0, 17, -1502002290);
    b = ff(b, c, d, a, x[i + 15] | 0, 22, 1236535329);
    a = gg(a, b, c, d, x[i + 1] | 0, 5, -165796510);
    d = gg(d, a, b, c, x[i + 6] | 0, 9, -1069501632);
    c = gg(c, d, a, b, x[i + 11] | 0, 14, 643717713);
    b = gg(b, c, d, a, x[i] | 0, 20, -373897302);
    a = gg(a, b, c, d, x[i + 5] | 0, 5, -701558691);
    d = gg(d, a, b, c, x[i + 10] | 0, 9, 38016083);
    c = gg(c, d, a, b, x[i + 15] | 0, 14, -660478335);
    b = gg(b, c, d, a, x[i + 4] | 0, 20, -405537848);
    a = gg(a, b, c, d, x[i + 9] | 0, 5, 568446438);
    d = gg(d, a, b, c, x[i + 14] | 0, 9, -1019803690);
    c = gg(c, d, a, b, x[i + 3] | 0, 14, -187363961);
    b = gg(b, c, d, a, x[i + 8] | 0, 20, 1163531501);
    a = gg(a, b, c, d, x[i + 13] | 0, 5, -1444681467);
    d = gg(d, a, b, c, x[i + 2] | 0, 9, -51403784);
    c = gg(c, d, a, b, x[i + 7] | 0, 14, 1735328473);
    b = gg(b, c, d, a, x[i + 12] | 0, 20, -1926607734);
    a = hh(a, b, c, d, x[i + 5] | 0, 4, -378558);
    d = hh(d, a, b, c, x[i + 8] | 0, 11, -2022574463);
    c = hh(c, d, a, b, x[i + 11] | 0, 16, 1839030562);
    b = hh(b, c, d, a, x[i + 14] | 0, 23, -35309556);
    a = hh(a, b, c, d, x[i + 1] | 0, 4, -1530992060);
    d = hh(d, a, b, c, x[i + 4] | 0, 11, 1272893353);
    c = hh(c, d, a, b, x[i + 7] | 0, 16, -155497632);
    b = hh(b, c, d, a, x[i + 10] | 0, 23, -1094730640);
    a = hh(a, b, c, d, x[i + 13] | 0, 4, 681279174);
    d = hh(d, a, b, c, x[i] | 0, 11, -358537222);
    c = hh(c, d, a, b, x[i + 3] | 0, 16, -722521979);
    b = hh(b, c, d, a, x[i + 6] | 0, 23, 76029189);
    a = hh(a, b, c, d, x[i + 9] | 0, 4, -640364487);
    d = hh(d, a, b, c, x[i + 12] | 0, 11, -421815835);
    c = hh(c, d, a, b, x[i + 15] | 0, 16, 530742520);
    b = hh(b, c, d, a, x[i + 2] | 0, 23, -995338651);
    a = ii(a, b, c, d, x[i] | 0, 6, -198630844);
    d = ii(d, a, b, c, x[i + 7] | 0, 10, 1126891415);
    c = ii(c, d, a, b, x[i + 14] | 0, 15, -1416354905);
    b = ii(b, c, d, a, x[i + 5] | 0, 21, -57434055);
    a = ii(a, b, c, d, x[i + 12] | 0, 6, 1700485571);
    d = ii(d, a, b, c, x[i + 3] | 0, 10, -1894986606);
    c = ii(c, d, a, b, x[i + 10] | 0, 15, -1051523);
    b = ii(b, c, d, a, x[i + 1] | 0, 21, -2054922799);
    a = ii(a, b, c, d, x[i + 8] | 0, 6, 1873313359);
    d = ii(d, a, b, c, x[i + 15] | 0, 10, -30611744);
    c = ii(c, d, a, b, x[i + 6] | 0, 15, -1560198380);
    b = ii(b, c, d, a, x[i + 13] | 0, 21, 1309151649);
    a = ii(a, b, c, d, x[i + 4] | 0, 6, -145523070);
    d = ii(d, a, b, c, x[i + 11] | 0, 10, -1120210379);
    c = ii(c, d, a, b, x[i + 2] | 0, 15, 718787259);
    b = ii(b, c, d, a, x[i + 9] | 0, 21, -343485551);
    a = add32(a, oa); b = add32(b, ob); c = add32(c, oc); d = add32(d, od);
  }
  function hex(n) {
    var s = "", j, t;
    for (j = 0; j < 4; j++) { t = (n >> (j * 8)) & 255; s += (t < 16 ? "0" : "") + t.toString(16); }
    return s;
  }
  return hex(a) + hex(b) + hex(c) + hex(d);
}
function utf8Bytes(str) {
  var out = [], i, c, c2;
  for (i = 0; i < str.length; i++) {
    c = str.charCodeAt(i);
    if (c < 128) out.push(c);
    else if (c < 2048) out.push((c >> 6) | 192, (c & 63) | 128);
    else if (c >= 55296 && c <= 56319 && i + 1 < str.length) {
      c2 = str.charCodeAt(++i);
      c = 65536 + ((c - 55296) << 10) + (c2 - 56320);
      out.push((c >> 18) | 240, ((c >> 12) & 63) | 128, ((c >> 6) & 63) | 128, (c & 63) | 128);
    } else out.push((c >> 12) | 224, ((c >> 6) & 63) | 128, (c & 63) | 128);
  }
  return out;
}
function baiduSign(q, salt) {
  return md5Hex(BAIDU_APPID + q + salt + BAIDU_SECRET);
}
function baiduBuildBody(text, from, to) {
  var salt = "" + new Date().getTime();
  return (
    "q=" +
    encodeUriParam(text) +
    "&from=" +
    from +
    "&to=" +
    to +
    "&appid=" +
    encodeUriParam(BAIDU_APPID) +
    "&salt=" +
    salt +
    "&sign=" +
    baiduSign(text, salt)
  );
}
function baiduHeaders() {
  return postHeader() + Const.NL + "Referer: https://fanyi-api.baidu.com/";
}
function baiduNotConfigured() {
  return (
    "\u767e\u5ea6\u7ffb\u8bd1\u5c1a\u672a\u914d\u7f6e\uff1a" +
    Const.NL +
    "\u767e\u5ea6\u7f51\u9875\u514d\u8d39\u63a5\u53e3\u5df2\u542f\u7528 Acs-Token \u98ce\u63a7\uff0c\u9700\u6539\u7528\u5b98\u65b9\u5f00\u653e\u5e73\u53f0\u63a5\u53e3\u3002" +
    Const.NL +
    "\u8bf7\u6253\u5f00\u6587\u4ef6\uff1aServices\\Baidu\\Service.js" +
    Const.NL +
    "\u5c06\u9876\u90e8 BAIDU_APPID \u4e0e BAIDU_SECRET \u586b\u5165\u4f60\u81ea\u5df1\u7684\u5bc6\u94a5\uff08\u514d\u8d39\u7533\u8bf7\uff1ahttps://fanyi-api.baidu.com/\uff09\u540e\u91cd\u542f\u8f6f\u4ef6\u3002"
  );
}
function serviceTranslateRequest(b, d, e) {
  b = prepareSource(b);
  b = limitSource(b);
  var from = isLanguage(d) ? codeFromLanguage(d) : "auto";
  var to = isLanguage(e) ? codeFromLanguage(e) : "zh";
  return new RequestData(
    HttpMethod.POST,
    "/api/trans/vip/translate",
    baiduBuildBody(b, from, to),
    baiduHeaders(),
    CodePage.UTF8
  );
}
function serviceTranslateResponse(b, d, e, g) {
  var text = "";
  var src = e,
    dst = g;
  var json = null;
  try {
    json = parseJSON(trimString(d));
  } catch (x) {
    json = null;
  }
  if (json && json.error_code) {
    if (json.error_code === "52003" || json.error_code === "54001" || json.error_code === "54003") {
      return new ResponseData(
        "\u767e\u5ea6\u7ffb\u8bd1\u5bc6\u94a5\u65e0\u6548\u6216\u672a\u914d\u7f6e\uff08" +
          json.error_code +
          "\uff09\u3002" +
          Const.NL +
          "\u8bf7\u68c0\u67e5 Services\\Baidu\\Service.js \u9876\u90e8\u7684 BAIDU_APPID / BAIDU_SECRET\u3002",
        src,
        dst
      );
    }
    return new ResponseData(
      "\u767e\u5ea6\u7ffb\u8bd1\u51fa\u9519\uff08" +
        json.error_code +
        "\uff09\uff1a" +
        (json.error_msg || ""),
      src,
      dst
    );
  }
  if (json && json.trans_result) {
    var arr = json.trans_result;
    for (var i = 0; i < arr.length; i++) {
      text += arr[i].dst || "";
      if (i < arr.length - 1) text += Const.NL;
    }
    if (json.from) {
      var f = languageFromCode(json.from);
      if (f) src = f;
    }
    if (json.to) {
      var t = languageFromCode(json.to);
      if (t) dst = t;
    }
  } else {
    text = "\u767e\u5ea6\u7ffb\u8bd1\u5931\u8d25\uff1a\u54cd\u5e94\u89e3\u6790\u5f02\u5e38\u3002" + Const.NL + (d || "").slice(0, 200);
  }
  return new ResponseData(text, src, dst);
}
function serviceDetectLanguageRequest(b) {
  b = limitSource(b);
  return new RequestData(
    HttpMethod.POST,
    "/api/trans/vip/translate",
    baiduBuildBody(b, "auto", "en"),
    baiduHeaders(),
    CodePage.UTF8
  );
}
function serviceDetectLanguageResponse(b) {
  var json = null;
  try {
    json = parseJSON(trimString(b));
  } catch (x) {
    json = null;
  }
  if (json && json.from) {
    var f = languageFromCode(json.from);
    if (f) return f;
  }
  return UNKNOWN_LANGUAGE;
}
