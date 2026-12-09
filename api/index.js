'use strict';
// Entry serverless Vercel: memakai handler aplikasi yang sama dengan server.js.
// Path asli (/api/... atau /uploads/...) diteruskan rewrite vercel.json
// lewat query __meri_path dan dibaca kembali oleh handler di server.js.
module.exports = require('../server.js');
