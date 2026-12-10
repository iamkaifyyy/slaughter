
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import readline from "node:readline";

import {
  killPort,
  validatePort
} from "../src/port-killer.js";

import {
  scanListeningPorts,
  hasSameProcessIdentity
} from "../src/port-scanner.js";

// Test 1: Port validation
test("accepts valid port numbers", () => {
  assert.equal(validatePort(3000), true);
  assert.equal(validatePort(5173), true);
  assert.equal(validatePort(65535), true);
});

// Test 2: Invalid port validation
test("rejects invalid port numbers", () => {
  assert.equal(validatePort(0), false);
  assert.equal(validatePort(-1), false);
  assert.equal(validatePort(65536), false);
  assert.equal(validatePort(3000.5), false);
  assert.equal(validatePort("hello"), false);
});

// Test 3: PID validation
test("requires a valid PID", async () => {
  await assert.rejects(
    killPort(3000),
    /A valid PID is required/
  );

  await assert.rejects(
    killPort(3000, { pid: -1 }),
    /A valid PID is required/
  );
});

// Test 4: Rejects a port outside the valid range
test("rejects an invalid port before termination", async () => {
  await assert.rejects(
    killPort(70000, { pid: 12345 }),
    /Invalid port number/
  );
});

// Test 5: Refuses to terminate a PID that isn't using the selected port
test("does not terminate a process on the wrong port", async () => {
  const result = await killPort(45678, {
    pid: 99999999
  });

  assert.equal(result.success, false);
  assert.match(result.message, /is not using port/);
});

// Test 6: Terminates the selected development process
test("terminates the selected Node.js process and releases its port", async (t) => {
  const child = spawn(
    process.execPath,
    ["tests/fixtures/server.js"],
    {
      stdio: ["ignore", "pipe", "pipe"]
    }
  );

  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGKILL");
    }
  });

  const lines = readline.createInterface({
    input: child.stdout
  });

  const readyPromise = new Promise((resolve, reject) => {
    lines.once("line", (line) => {
      if (line.startsWith("READY:")) {
        resolve(Number(line.slice(6)));
      } else {
        reject(new Error(`Unexpected server output: ${line}`));
      }
    });

    child.once("error", reject);

    child.once("exit", (code) => {
      reject(new Error(`Test server exited early: ${code}`));
    });
  });

  const port = await readyPromise;
  const pid = child.pid;

  assert.ok(pid > 0);
  assert.ok(port > 0);

  const before = scanListeningPorts().find(
    (item) => item.pid === pid && item.port === port
  );

  assert.ok(before, "Test process should be detected before termination");

  const exitPromise = once(child, "exit");

  const result = await killPort(port, {
    pid,
    timeoutMs: 5000,
    pollIntervalMs: 100
  });

  assert.equal(result.success, true);
  assert.equal(result.released, true);
  assert.equal(result.signal, "SIGTERM");
  assert.equal(result.pid, pid);
  assert.equal(result.port, port);


  await exitPromise;

  lines.close();

  const after = scanListeningPorts().find(
    (item) => item.pid === pid && item.port === port
  );

  assert.equal(after, undefined);
});



test("accepts the same process identity", () => {
  const original = {
    pid: 1234,
    command: "node server.js",
    startTime: "Wed Dec 10 22:00:00 2026"
  };

  const current = { ...original };

  assert.equal(
    hasSameProcessIdentity(original, current),
    true
  );
});

test("rejects a reused PID with a different start time", () => {
  const original = {
    pid: 1234,
    command: "node server.js",
    startTime: "Wed Dec 10 22:00:00 2026"
  };

  const replacement = {
    ...original,
    startTime: "Wed Dec 10 22:05:00 2026"
  };

  assert.equal(
    hasSameProcessIdentity(original, replacement),
    false
  );
});

test("rejects a process with a different command", () => {
  const original = {
    pid: 1234,
    command: "node server.js",
    startTime: "Wed Dec 10 22:00:00 2026"
  };

  const replacement = {
    ...original,
    command: "node another-server.js"
  };

  assert.equal(
    hasSameProcessIdentity(original, replacement),
    false
  );
});

test("rejects an unverifiable process identity", () => {
  const original = {
    pid: 1234,
    command: "node server.js",
    startTime: null
  };

  assert.equal(
    hasSameProcessIdentity(original, original),
    false
  );
});
