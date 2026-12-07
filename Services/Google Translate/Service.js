// Google Translate service for QTranslate 6.x
// 修复版：client=gtx 接口，无需 tk 签名（Google 已忽略该参数）
function serviceHeader() {
  return new ServiceHeader(
    1,
    "Google",
    "Google's free online language translation service instantly translates text and web pages." +
      Const.NL2 +
      serviceHost() +
      Const.NL2 +
      "\u00a9 2020 Google",
    Capability.TRANSLATE | Capability.DETECT_LANGUAGE | Capability.LISTEN
  );
}
function serviceHost(a, b, c) {
  return "https://translate.google." + (Options.GoogleDomain || "com");
}
function serviceLink(a, b, c) {
  var h = serviceHost() + "/";
  a &&
    ((b = isLanguage(b) ? codeFromLanguage(b) : "auto"),
    (c = isLanguage(c) ? codeFromLanguage(c) : "auto"),
    (h += format("#{0}/{1}/{2}", b, c, encodeGetParam(a))));
  return h;
}
SupportedLanguages = [
  -1,
  "auto",
  "af",
  "az",
  "sq",
  "ar",
  "hy",
  "eu",
  "be",
  "bg",
  "ca",
  "zh-CN",
  "zh-TW",
  "hr",
  "cs",
  "da",
  "nl",
  "en",
  "et",
  "fi",
  "tl",
  "fr",
  "gl",
  "de",
  "el",
  "ht",
  "iw",
  "hi",
  "hu",
  "is",
  "id",
  "it",
  "ga",
  "ja",
  "ka",
  "ko",
  "lv",
  "lt",
  "mk",
  "ms",
  "mt",
  "no",
  "fa",
  "pl",
  "pt",
  "ro",
  "ru",
  "sr",
  "sk",
  "sl",
  "es",
  "sw",
  "sv",
  "th",
  "tr",
  "uk",
  "ur",
  "vi",
  "cy",
  "yi",
  "eo",
  "hmn",
  "la",
  "lo",
  "kk",
  "uz",
  "si",
  "tg",
  "te",
  "km",
  "mn",
  "kn",
  "ta",
  "mr",
  "bn",
  "tt",
];
function serviceDetectLanguageRequest(a) {
  a = limitSource(a);
  var b = "/translate_a/single?client=gtx&sl=auto&dt=ld&ie=UTF-8&oe=UTF-8&q=" + encodeUriParam(a);
  return new RequestData(HttpMethod.GET, b, null);
}
function serviceDetectLanguageResponse(a) {
  a = parseJSON(a);
  return getSourceLanguage(a);
}
function serviceTranslateRequest(a, b, c) {
  a = limitSource(a);
  var h = format(
    "/translate_a/single?client=gtx&sl={0}&tl={1}&hl={2}&dt=bd&dt=t&dt=ld&dt=rm&ie=UTF-8&oe=UTF-8",
    codeFromLanguage(b),
    codeFromLanguage(c),
    Options.LanguageCode || "en"
  );
  var q = encodeUriParam(a);
  if (q.length > Const.MAX_URI_LEN) {
    return new RequestData(HttpMethod.POST, h, "q=" + q);
  }
  return new RequestData(HttpMethod.GET, h + "&q=" + q, null);
}
function serviceTranslateResponse(a, b, c, h) {
  a = parseJSON(b);
  var g = (b = ""),
    d,
    e;
  if (a) {
    var f = a[0];
    if (f)
      for (d = 0; d < f.length; d++)
        (e = f[d]) &&
          0 !== e.length &&
          ((b += e[0] || ""),
          2 < e.length && d === f.length - 1 && (g = e[2] || ""));
    if ((f = a[1]))
      for (d = 0; d < f.length; d++)
        if (((e = f[d]), !(3 > e.length))) {
          b += Const.NL2 + e[0] + ":";
          var l = e[2];
          for (e = 0; e < l.length; e++) {
            var k = l[e];
            1 < k.length &&
              ((b += Const.NL + "    " + k[0]),
              (k = k[1]) && 0 < k.length && (b += " (" + k.join(", ") + ")"));
          }
        }
    isLanguage(c) || (c = getSourceLanguage(a));
  }
  return new ResponseData(trimString(b), c, h, g);
}
function getSourceLanguage(a) {
  return !a || 9 > a.length
    ? UNKNOWN_LANGUAGE
    : (a = a[8]) && 0 !== a.length
    ? languageFromCode(a[0][0])
    : UNKNOWN_LANGUAGE;
}
function serviceListenRequest(a, b, c) {
  a = format(
    "/translate_tts?ie=UTF-8&q={0}&tl={1}&client=gtx",
    encodeGetParam(a),
    codeFromLanguage(b)
  );
  c && (a += "&ttsspeed=0.24");
  return new RequestData(HttpMethod.GET, a);
}
