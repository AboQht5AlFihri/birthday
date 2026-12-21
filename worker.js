// Cloudflare Worker: يخفي رابط الويب هوك + يتأكد من Turnstile قبل ما يمرّر التهنئة
// Variables المطلوبة:
//   DISCORD_WEBHOOK  (Secret)  رابط الويب هوك
//   TURNSTILE_SECRET (Secret)  Secret key من Turnstile
//   ALLOWED_ORIGIN   (Text)    https://aboqht5alfihri.github.io
