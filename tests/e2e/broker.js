const { Aedes } = require('aedes'), ws = require('websocket-stream'), http = require('http');
(async () => { const aedes = await Aedes.createBroker(); const s = http.createServer(); ws.createServer({ server: s }, aedes.handle); s.listen(8081, () => console.log('broker 8081')); })();
