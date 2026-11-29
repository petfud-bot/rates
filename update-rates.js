const https = require('https');
const fs = require('fs');

const today = new Date().toISOString().slice(0, 10);

const xml =
  '<?xml version="1.0" encoding="utf-8"?>' +
  '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">' +
  '<soap:Body>' +
  '<KeyRateXML xmlns="http://web.cbr.ru/">' +
  '<fromDate>2013-01-01</fromDate>' +
  '<ToDate>' + today + '</ToDate>' +
  '</KeyRateXML>' +
  '</soap:Body>' +
  '</soap:Envelope>';

const options = {
  hostname: 'www.cbr.ru',
  path: '/DailyInfoWebServ/DailyInfo.asmx',
  method: 'POST',
  headers: {
    'Content-Type': 'text/xml; charset=utf-8',
    'SOAPAction': 'http://web.cbr.ru/KeyRateXML',
    'Content-Length': Buffer.byteLength(xml),
    'User-Agent': 'Mozilla/5.0 (compatible; rates-updater)',
  },
};

const req = https.request(options, (res) => {
  let body = '';
  res.on('data', (chunk) => (body += chunk));
  res.on('end', () => {
    const text = body.replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const re = /<DT>(\d{4}-\d{2}-\d{2})[^<]*<\/DT>[\s\S]*?<Rate>([\d.,]+)<\/Rate>/g;
    const rows = [];
    let m;
    while ((m = re.exec(text)) !== null) {
      const p = m[1].split('-');
      rows.push({ date: p[2] + '.' + p[1] + '.' + p[0], rate: m[2].replace('.', ',') });
    }
    if (rows.length === 0) {
      console.error('CBR returned no data; rates.js left unchanged.');
      process.exit(1);
    }
    rows.sort((a, b) => {
      const A = a.date.split('.').reverse().join('');
      const B = b.date.split('.').reverse().join('');
      return A < B ? -1 : A > B ? 1 : 0;
    });
    const js =
      'var CBR_UPDATED = "' + today + '";\n' +
      'var CBR_RATES = [\n' +
      rows.map((r) => '  {"date":"' + r.date + '","rate":"' + r.rate + '"}').join(',\n') +
      '\n];\n';
    fs.writeFileSync('rates.js', js);
    console.log('Rows written: ' + rows.length + ', latest: ' + rows[rows.length - 1].date);
  });
});

req.on('error', (e) => {
  console.error('Request error: ' + e.message);
  process.exit(1);
});
req.write(xml);
req.end();