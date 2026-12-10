import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import { scanListeningPorts } from "../src/port-scanner.js";

test("detects a Node.js server listening on a TCP port", async (t) => {
  const server = http.createServer((req, res) => {
    res.end("Scanner test");
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  t.after(async () => {
    if (server.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  const address = server.address();
  const port = address.port;

  const results = scanListeningPorts();

  const detected = results.find(
    (item) => item.port === port
  );

  assert.ok(detected, `Port ${port} should be detected`);
  assert.equal(detected.pid, process.pid);
  assert.equal(detected.port, port);
  assert.ok(detected.name.length > 0);
  assert.ok(detected.command.length > 0);
  assert.ok(
    detected.startTime,
    "Process start time should be detected"
  );
});

test("returns an array of process entries", () => {
  const results = scanListeningPorts();

  assert.ok(Array.isArray(results));

  for (const item of results) {
    assert.equal(typeof item.pid, "number");
    assert.equal(typeof item.port, "number");
    assert.equal(typeof item.name, "string");
    assert.equal(typeof item.command, "string");

    assert.ok(
      item.startTime === null ||
      typeof item.startTime === "string"
    );
  }
});
