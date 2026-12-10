
import http from "node:http";

const server = http.createServer((req, res) => {
  res.end("Slaughter test server is running!");
});

server.listen(45679, () => {
  console.log("Test server running on port 45679");
});
 

// code for testing actual running processes 