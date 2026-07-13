const fs = require('fs');

let page = fs.readFileSync('src/pages/master-checksheet/TipeJawabanPage.jsx', 'utf8');

// Replace API_URL
page = page.replace(
  `import { API_URL } from "../../config";`,
  ``
);
page = page.replace(/\$\{API_URL\}/g, '');

fs.writeFileSync('src/pages/master-checksheet/TipeJawabanPage.jsx', page);
console.log('Fixed API_URL in TipeJawabanPage');
