const http = require('http');
const fs = require('fs').promises;
const { program } = require('commander');
const { XMLBuilder } = require('fast-xml-parser');
const url = require('url');

program
  .helpOption(false)
  .requiredOption('-i, --input <path>', 'шлях до файлу')
  .requiredOption('-h, --host <address>', 'адреса сервера')
  .requiredOption('-p, --port <number>', 'порт сервера')
  .parse(process.argv);

const options = program.opts();

const server = http.createServer(async (req, res) => {
  try {
    // Читання файлу асинхронно [cite: 6, 48]
    let rawData;
    try {
      rawData = await fs.readFile(options.input, 'utf8');
    } catch (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end("Cannot find input file"); // Вимога [cite: 40]
    }

    // Парсинг JSON Lines [cite: 5]
    const houses = rawData.trim().split('\n').map(line => JSON.parse(line));

    // Параметри фільтрації [cite: 98-99]
    const queryObject = url.parse(req.url, true).query;
    let filtered = houses;

    if (queryObject.furnished === 'true') {
      filtered = filtered.filter(h => h.furnishingstatus === 'furnished');
    }

    if (queryObject.max_price) {
      const maxPrice = parseFloat(queryObject.max_price);
      filtered = filtered.filter(h => parseFloat(h.price) < maxPrice);
    }

    const builder = new XMLBuilder({ format: true, ignoreAttributes: false });
    const xmlResult = {
      houses: {
        house: filtered.map(h => ({
          price: h.price,
          area: h.area,
          furnishingstatus: h.furnishingstatus
        }))
      }
    };

    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.end(builder.build(xmlResult));

  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end(`Internal Server Error: ${error.message}`);
  }
});

server.listen(options.port, options.host, () => {
  console.log(`Server running at http://${options.host}:${options.port}/`);
});