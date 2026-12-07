// Youdao (有道翻译) service for QTranslate 6.x
// ============================================================================
// 修复说明：有道网页版旧接口 fanyi.youdao.com/translate 已下线。
// 本服务改用官方新版接口 dict.youdao.com/webtranslate：
//   * 请求需要 MD5 签名（client/mysticTime/product/key）
//   * 响应是 AES-128-CBC + Base64URL 加密，密钥由两段固定字符串 MD5 派生
//   * 已在 QTranslate 的 JScript(ES3) 环境中纯 JS 实现 MD5 / AES / Base64
//
// 双通道设计（YD_MODE）：
//   "auto"   —— 默认。能走移动端就走移动端（译文真实），否则走 webtranslate
//   "mobile" —— 强制 m.youdao.com 移动端：译文真实，支持"任意语言→中文"和
//               "中文→英文"，原文上限约 900 字符
//   "web"    —— 强制 dict.youdao.com/webtranslate：全语种、长文本，
//               但部分网络出口 IP 会被有道投喂"假语料"（译文与原文无关），
//               若发现译文跑题，请改回 "auto"
// ============================================================================
var YD_MODE = "auto";

function serviceHeader() {
  return new ServiceHeader(
    26,
    "youdao",
    "\u6709\u9053\u7ffb\u8bd1\u63d0\u4f9b\u5373\u65f6\u514d\u8d39\u7684\u4e2d\u3001\u82f1\u3001\u65e5\u3001\u97e9\u3001\u6cd5\u3001\u4fc4\u3001\u897f\u73ed\u7259\u6587\u5168\u6587\u7ffb\u8bd1\u3001\u7f51\u9875\u7ffb\u8bd1\u670d\u52a1\u3002" +
      Const.NL2 +
      "https://fanyi.youdao.com/" +
      Const.NL2 +
      "\u00a9 2024 \u7f51\u6613\u516c\u53f8",
    Capability.TRANSLATE | Capability.DETECT_LANGUAGE | Capability.LISTEN
  );
}
var YD_HOST = "https://dict.youdao.com";
function serviceHost(a, b, c) {
  return YD_HOST;
}
function serviceLink(a, b, c, d) {
  return "https://fanyi.youdao.com/";
}
SupportedLanguages = [
  -1,
  "AUTO",
  -1,
  -1,
  -1,
  "ar",
  -1,
  -1,
  -1,
  -1,
  -1,
  "zh-CHS",
  "zh-CHS",
  -1,
  -1,
  -1,
  -1,
  "en",
  -1,
  -1,
  -1,
  "fr",
  -1,
  "de",
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  "id",
  "it",
  -1,
  "ja",
  -1,
  "ko",
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  "pt",
  -1,
  "ru",
  -1,
  -1,
  -1,
  "es",
  -1,
  -1,
  -1,
  -1,
  -1,
  -1,
  "vi",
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
// ================= 工具函数（ES3 兼容） =================
var YD_KEY_STR =
  "ydsecret://query/key/B*RGygVywfNBwpmBaZg*WT7SIOUP2T0C9WHMZN39j^DAdaZhAnxvGcCY6VYFwnHl";
var YD_IV_STR =
  "ydsecret://query/iv/C@lZe2YzHtZ2CYgaXKSVfsb7Y4QWHjITPPQofnBizTxdhIrH75VrMPKJU2B7npM6k";
var YD_SIGN_KEY = "fsdsogkndfokasodnaso";

function ydUtf8Bytes(str) {
  var out = [], i, c, c2;
  for (i = 0; i < str.length; i++) {
    c = str.charCodeAt(i);
    if (c < 128) out.push(c);
    else if (c < 2048) {
      out.push((c >> 6) | 192, (c & 63) | 128);
    } else if (c >= 55296 && c <= 56319 && i + 1 < str.length) {
      c2 = str.charCodeAt(++i);
      c = 65536 + ((c - 55296) << 10) + (c2 - 56320);
      out.push((c >> 18) | 240, ((c >> 12) & 63) | 128, ((c >> 6) & 63) | 128, (c & 63) | 128);
    } else {
      out.push((c >> 12) | 224, ((c >> 6) & 63) | 128, (c & 63) | 128);
    }
  }
  return out;
}
function ydUtf8String(bytes) {
  var out = "", i = 0, c, c2, c3;
  while (i < bytes.length) {
    c = bytes[i++];
    if (c < 128) out += String.fromCharCode(c);
    else if (c < 224) {
      c2 = bytes[i++];
      out += String.fromCharCode(((c & 31) << 6) | (c2 & 63));
    } else if (c < 240) {
      c2 = bytes[i++];
      c3 = bytes[i++];
      out += String.fromCharCode(((c & 15) << 12) | ((c2 & 63) << 6) | (c3 & 63));
    } else {
      c2 = bytes[i++];
      c3 = bytes[i++];
      var c4 = bytes[i++];
      var cp = ((c & 7) << 18) | ((c2 & 63) << 12) | ((c3 & 63) << 6) | (c4 & 63);
      cp -= 65536;
      out += String.fromCharCode(55296 + (cp >> 10), 56320 + (cp & 1023));
    }
  }
  return out;
}
function ydBase64Bytes(str) {
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var out = [], i, buf = 0, bits = 0, idx;
  str = (str || "").replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9\+\/\=]/g, "");
  for (i = 0; i < str.length; i++) {
    if (str.charAt(i) === "=") break;
    idx = chars.indexOf(str.charAt(i));
    if (idx < 0) continue;
    buf = (buf << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 255);
    }
  }
  return out;
}
function ydMd5(str) {
  function add32(x, y) {
    var l = (x & 0xffff) + (y & 0xffff);
    var m = (x >> 16) + (y >> 16) + (l >> 16);
    return (m << 16) | (l & 0xffff);
  }
  function rol(n, c) {
    return (n << c) | (n >>> (32 - c));
  }
  function cmn(q, a, b, x, s, t) {
    return add32(rol(add32(add32(a, q), add32(x, t)), s), b);
  }
  function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
  function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
  function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
  function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }
  var bytes = ydUtf8Bytes(str), n = bytes.length;
  var x = [], i;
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
    a = add32(a, oa);
    b = add32(b, ob);
    c = add32(c, oc);
    d = add32(d, od);
  }
  function hex(n) {
    var s = "", j, t;
    for (j = 0; j < 4; j++) {
      t = (n >> (j * 8)) & 255;
      s += (t < 16 ? "0" : "") + t.toString(16);
    }
    return s;
  }
  return hex(a) + hex(b) + hex(c) + hex(d);
}
var YD_SBOX = (function () {
  var h =
    "637c777bf26b6fc53001672bfed7ab76ca82c97dfa5947f0add4a2af9ca472c0b7fd9326363ff7cc34a5e5f171d8311504c723c31896059a071280e2eb27b27509832c1a1b6e5aa0523bd6b329e32f8453d100ed20fcb15b6acbbe394a4c58cfd0efaafb434d338545f9027f503c9fa851a3408f929d38f5bcb6da2110fff3d2cd0c13ec5f974417c4a77e3d645d197360814fdc222a908846eeb814de5e0bdbe0323a0a4906245cc2d3ac629195e479e7c8376d8dd54ea96c56f4ea657aae08ba78252e1ca6b4c6e8dd741f4bbd8b8a703eb5664803f60e613557b986c11d9ee1f8981169d98e949b1e87e9ce5528df8ca1890dbfe6426841992d0fb054bb16";
  var s = [], i;
  for (i = 0; i < 256; i++) s[i] = parseInt(h.substr(i * 2, 2), 16);
  return s;
})();
var YD_ISBOX = (function () {
  var s = [], i;
  for (i = 0; i < 256; i++) s[YD_SBOX[i]] = i;
  return s;
})();
function ydXtime(a) {
  a <<= 1;
  return a & 0x100 ? (a ^ 0x11b) & 0xff : a & 0xff;
}
function ydMul(a, b) {
  var r = 0;
  while (b) {
    if (b & 1) r ^= a;
    a = ydXtime(a);
    b >>= 1;
  }
  return r & 0xff;
}
function ydExpandKey(key) {
  var w = [], i, t, rcon = 1;
  for (i = 0; i < 4; i++)
    w[i] = (key[i * 4] << 24) | (key[i * 4 + 1] << 16) | (key[i * 4 + 2] << 8) | key[i * 4 + 3];
  for (i = 4; i < 44; i++) {
    t = w[i - 1];
    if (i % 4 === 0) {
      t = ((t << 8) | (t >>> 24)) & 0xffffffff;
      t =
        (YD_SBOX[(t >>> 24) & 0xff] << 24) |
        (YD_SBOX[(t >>> 16) & 0xff] << 16) |
        (YD_SBOX[(t >>> 8) & 0xff] << 8) |
        YD_SBOX[t & 0xff];
      t = (t ^ (rcon << 24)) & 0xffffffff;
      rcon = ydXtime(rcon);
    }
    w[i] = (w[i - 4] ^ t) & 0xffffffff;
  }
  return w;
}
function ydInvShiftRows(s) {
  var t = s.slice(0), c, r;
  for (c = 0; c < 4; c++)
    for (r = 0; r < 4; r++) s[c * 4 + r] = t[((c - r + 4) % 4) * 4 + r];
}
function ydDecryptBlock(w, inp, out) {
  var s = [], i, r, k, a0, a1, a2, a3;
  for (i = 0; i < 16; i++) s[i] = inp[i];
  for (i = 0; i < 4; i++) {
    k = w[40 + i];
    s[i * 4] ^= (k >>> 24) & 0xff;
    s[i * 4 + 1] ^= (k >>> 16) & 0xff;
    s[i * 4 + 2] ^= (k >>> 8) & 0xff;
    s[i * 4 + 3] ^= k & 0xff;
  }
  for (r = 9; r >= 1; r--) {
    ydInvShiftRows(s);
    for (i = 0; i < 16; i++) s[i] = YD_ISBOX[s[i]];
    for (i = 0; i < 4; i++) {
      k = w[r * 4 + i];
      s[i * 4] ^= (k >>> 24) & 0xff;
      s[i * 4 + 1] ^= (k >>> 16) & 0xff;
      s[i * 4 + 2] ^= (k >>> 8) & 0xff;
      s[i * 4 + 3] ^= k & 0xff;
    }
    for (i = 0; i < 4; i++) {
      a0 = s[i * 4];
      a1 = s[i * 4 + 1];
      a2 = s[i * 4 + 2];
      a3 = s[i * 4 + 3];
      s[i * 4] = ydMul(a0, 14) ^ ydMul(a1, 11) ^ ydMul(a2, 13) ^ ydMul(a3, 9);
      s[i * 4 + 1] = ydMul(a0, 9) ^ ydMul(a1, 14) ^ ydMul(a2, 11) ^ ydMul(a3, 13);
      s[i * 4 + 2] = ydMul(a0, 13) ^ ydMul(a1, 9) ^ ydMul(a2, 14) ^ ydMul(a3, 11);
      s[i * 4 + 3] = ydMul(a0, 11) ^ ydMul(a1, 13) ^ ydMul(a2, 9) ^ ydMul(a3, 14);
    }
  }
  ydInvShiftRows(s);
  for (i = 0; i < 16; i++) s[i] = YD_ISBOX[s[i]];
  for (i = 0; i < 4; i++) {
    k = w[i];
    s[i * 4] ^= (k >>> 24) & 0xff;
    s[i * 4 + 1] ^= (k >>> 16) & 0xff;
    s[i * 4 + 2] ^= (k >>> 8) & 0xff;
    s[i * 4 + 3] ^= k & 0xff;
  }
  for (i = 0; i < 16; i++) out[i] = s[i];
}
function ydHexToBytes(hex) {
  var out = [], i;
  for (i = 0; i < hex.length; i += 2) out.push(parseInt(hex.substr(i, 2), 16));
  return out;
}
function ydDecryptResponse(raw) {
  var data = ydBase64Bytes(raw);
  if (!data.length) return raw;
  var key = ydHexToBytes(ydMd5(YD_KEY_STR));
  var iv = ydHexToBytes(ydMd5(YD_IV_STR));
  var w = ydExpandKey(key);
  var plain = [], prev = iv, blk = [], i, j, off;
  for (off = 0; off + 16 <= data.length; off += 16) {
    ydDecryptBlock(w, data.slice(off, off + 16), blk);
    for (j = 0; j < 16; j++) plain.push(blk[j] ^ prev[j]);
    prev = data.slice(off, off + 16);
  }
  var text = ydUtf8String(plain);
  // 服务端会把明文首块打乱，按已知结构还原 JSON
  var i1 = text.indexOf('lateResult"');
  if (i1 > 0) text = '{"trans' + text.slice(i1);
  else {
    var i2 = text.indexOf("{");
    if (i2 > 0) text = text.slice(i2);
  }
  var last = text.lastIndexOf("}");
  if (last > 0) text = text.slice(0, last + 1);
  return text;
}
function ydBuildBody(text, from, to) {
  var mt = "" + new Date().getTime();
  var sign = ydMd5(
    "client=fanyideskweb&mysticTime=" + mt + "&product=webfanyi&key=" + YD_SIGN_KEY
  );
  return (
    "i=" +
    encodeUriParam(text) +
    "&from=" +
    from +
    "&to=" +
    to +
    "&domain=0&dictResult=true&keyid=webfanyi&sign=" +
    sign +
    "&client=fanyideskweb&product=webfanyi&appVersion=1.0.0&vendor=web" +
    "&pointParam=client,mysticTime,product&mysticTime=" +
    mt +
    "&keyfrom=fanyi.web"
  );
}
function ydHeaders() {
  return (
    postHeader() +
    Const.NL +
    "Referer: https://fanyi.youdao.com/" +
    Const.NL +
    "Origin: https://fanyi.youdao.com" +
    Const.NL +
    "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" +
    Const.NL +
    "Cookie: OUTFOX_SEARCH_USER_ID=1597342604@10.108.160.137"
  );
}
// ================= 服务实现 =================
function ydIsZh(x) {
  return x === "zh-CHS" || x === "zh-CHT" || x === "zh";
}
function ydIsEn(x) {
  return x === "en";
}
// 判断本次请求是否可以走移动端接口
function ydUseMobile(b, c) {
  if (YD_MODE === "web") return false;
  if (YD_MODE === "mobile") return true;
  var src = isLanguage(b) ? codeFromLanguage(b) : "AUTO";
  var dst = isLanguage(c) ? codeFromLanguage(c) : "zh-CHS";
  if (ydIsZh(dst)) return true;               // 任意 → 中文
  if (ydIsZh(src) && ydIsEn(dst)) return true; // 中文 → 英文
  if (src === "AUTO" && ydIsEn(dst)) return true;
  return false;
}
function serviceTranslateRequest(a, b, c) {
  a = prepareSource(a);
  YD_HOST = ydUseMobile(b, c) ? "https://m.youdao.com" : "https://dict.youdao.com";
  if (ydUseMobile(b, c)) {
    a = limitSource(a, 900);
    return new RequestData(
      HttpMethod.GET,
      "/translate?inputtext=" + encodeGetParam(a) + "&keyfrom=webfanyi&type=AUTO",
      null,
      getHeader() +
        Const.NL +
        "User-Agent: Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1" +
        Const.NL +
        "Referer: https://m.youdao.com/"
    );
  }
  a = limitSource(a);
  var body = ydBuildBody(
    a,
    isLanguage(b) ? codeFromLanguage(b) : "AUTO",
    isLanguage(c) ? codeFromLanguage(c) : "zh-CHS"
  );
  return new RequestData(
    HttpMethod.POST,
    "/webtranslate",
    body,
    ydHeaders(),
    CodePage.UTF8
  );
}
function serviceTranslateResponse(a, b, c, d) {
  if (ydUseMobile(c, d)) {
    var seg = stringFindSub(b, '<ul id="translateResult">', false, "</ul>", false);
    var lines = [], re = /<li>([\s\S]*?)<\/li>/g, mm;
    while ((mm = re.exec(seg))) lines.push(unquoteHtml(stripHtml(mm[1])));
    return new ResponseData(lines.join(Const.NL), c, d);
  }
  var text = "";
  var src = c,
    dst = d;
  var json = null;
  try {
    json = parseJSON(ydDecryptResponse(trimString(b)));
  } catch (e) {
    json = null;
  }
  if (json && json.translateResult) {
    var i, j, line, arr0 = json.translateResult;
    for (i = 0; i < arr0.length; i++) {
      line = arr0[i];
      if (line && typeof line.length === "number") {
        for (j = 0; j < line.length; j++) text += (line[j] && line[j].tgt) || "";
      } else if (line) {
        text += line.tgt || "";
      }
      if (i < arr0.length - 1) text += Const.NL;
    }
    if (json.smartResult && json.smartResult.entries) {
      for (i = 0; i < json.smartResult.entries.length; i++)
        text += Const.NL + json.smartResult.entries[i];
    }
    if (json.type) {
      var p = json.type.indexOf("2");
      if (p > 0) {
        src = languageFromCode(json.type.slice(0, p));
        dst = languageFromCode(json.type.slice(p + 1));
      }
    }
  } else if (json && (json.errorCode || json.code)) {
    text = "\u6709\u9053\u8fd4\u56de\u9519\u8bef\uff1a" + (json.errorCode || json.code) + " " + (json.msg || "");
  } else {
    text = "\u6709\u9053\u7ffb\u8bd1\u5931\u8d25\uff1a\u54cd\u5e94\u89e3\u6790\u5f02\u5e38\u3002" + Const.NL + (b || "").slice(0, 200);
  }
  return new ResponseData(text, src, dst);
}
function serviceDetectLanguageRequest(a) {
  YD_HOST = YD_MODE !== "web" ? "https://m.youdao.com" : "https://dict.youdao.com";
  if (YD_MODE !== "web") {
    a = limitSource(a, 900);
    return new RequestData(
      HttpMethod.GET,
      "/translate?inputtext=" + encodeGetParam(a) + "&keyfrom=webfanyi&type=AUTO",
      null,
      getHeader() + Const.NL + "Referer: https://m.youdao.com/"
    );
  }
  a = limitSource(a);
  return new RequestData(
    HttpMethod.POST,
    "/webtranslate",
    ydBuildBody(a, "AUTO", "zh-CHS"),
    ydHeaders(),
    CodePage.UTF8
  );
}
function serviceDetectLanguageResponse(a) {
  if (YD_MODE !== "web") return UNKNOWN_LANGUAGE;
  var json = null;
  try {
    json = parseJSON(ydDecryptResponse(trimString(a)));
  } catch (e) {
    json = null;
  }
  if (json && json.type) {
    var p = json.type.indexOf("2");
    if (p > 0) return languageFromCode(json.type.slice(0, p));
  }
  return UNKNOWN_LANGUAGE;
}
function serviceListenRequest(a, b, c) {
  YD_HOST = "https://dict.youdao.com";
  var code = isLanguage(b) ? codeFromLanguage(b) : "en";
  if (YD_MODE !== "web") code = code === "en" ? "en" : "zh";
  if (code === "zh-CHS" || code === "zh-CHT") code = "zh";
  var uri = "/dictvoice?audio=" + encodeGetParam(a) + "&le=" + code;
  return new RequestData(HttpMethod.GET, uri);
}