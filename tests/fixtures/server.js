
import http from "node:http";

const server = http.createServer((req, res) => {
  res.end("Slaughter automated test server");
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();

  console.log(`READY:${address.port}`);
});
