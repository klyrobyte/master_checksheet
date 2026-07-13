const fs = require('fs');

const cssPath = 'src/components/layout/Sidebar.css';
let raw = fs.readFileSync(cssPath);

// Remove null bytes
let clean = Buffer.from(raw.filter(b => b !== 0)).toString('utf8');

// Let's also remove any leading BOM (Byte Order Mark) 0xFFFE or 0xFEFF
if (clean.charCodeAt(0) === 0xFEFF || clean.charCodeAt(0) === 0xFFFE) {
  clean = clean.slice(1);
}
// Strip weird characters that might be left at the start
clean = clean.replace(/^\uFEFF/g, '');

fs.writeFileSync(cssPath, clean, 'utf8');
console.log('Fixed CSS Encoding');
