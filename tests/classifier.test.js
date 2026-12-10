
import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyProcess,
  categorizeProcesses
} from "../src/classifier.js";

// Test 1: Backend process
test("classifies Node.js backend processes", () => {
  const process = {
    pid: 1001,
    name: "node",
    command: "node server.js",
    port: 3000
  };

  const result = classifyProcess(process);

  assert.equal(result.category, "Backend / API");
  assert.equal(result.safeToTerminate, true);
});

// Test 2: Frontend process
test("classifies Vite frontend processes", () => {
  const process = {
    pid: 1002,
    name: "node",
    command: "node vite",
    port: 5173
  };

  const result = classifyProcess(process);

  assert.equal(result.category, "Frontend / Development");
  assert.equal(result.safeToTerminate, true);
});

// Test 3: Mobile development process
test("classifies Expo processes", () => {
  const process = {
    pid: 1003,
    name: "node",
    command: "expo start",
    port: 8081
  };

  const result = classifyProcess(process);

  assert.equal(result.category, "Mobile Development");
  assert.equal(result.safeToTerminate, true);
});

// Test 4: Docker protection
test("protects Docker processes", () => {
  const process = {
    pid: 1004,
    name: "com.docker.backend",
    command: "com.docker.backend",
    port: 2375
  };

  const result = classifyProcess(process);

  assert.equal(result.category, "Docker");
  assert.equal(result.safeToTerminate, false);
});

// Test 5: Database protection
test("protects database processes", () => {
  const process = {
    pid: 1005,
    name: "redis-server",
    command: "redis-server",
    port: 6379
  };

  const result = classifyProcess(process);

  assert.equal(result.category, "Database");
  assert.equal(result.safeToTerminate, false);
});

// Test 6: Unknown process protection
test("protects unknown processes", () => {
  const process = {
    pid: 1006,
    name: "unknown-app",
    command: "unknown-app",
    port: 9000
  };

  const result = classifyProcess(process);

  assert.equal(result.category, "Other / Unknown");
  assert.equal(result.safeToTerminate, false);
});

// Test 7: Protected application
test("protects Electron applications", () => {
  const process = {
    pid: 1007,
    name: "Electron",
    command: "node server.js",
    port: 3001
  };

  const result = classifyProcess(process);

  assert.equal(result.category, "Backend / API");
  assert.equal(result.safeToTerminate, false);
});

// Test 8: Multiple processes
test("categorizes multiple processes", () => {
  const processes = [
    {
      pid: 1008,
      name: "node",
      command: "node server.js",
      port: 3000
    },
    {
      pid: 1009,
      name: "redis-server",
      command: "redis-server",
      port: 6379
    }
  ];

  const results = categorizeProcesses(processes);

  assert.equal(results.length, 2);

  assert.equal(results[0].category, "Backend / API");
  assert.equal(results[0].safeToTerminate, true);

  assert.equal(results[1].category, "Database");
  assert.equal(results[1].safeToTerminate, false);
});

// Test 9: Original process information is preserved
test("preserves original process information", () => {
  const process = {
    pid: 1010,
    name: "node",
    command: "node server.js",
    port: 3000
  };

  const result = classifyProcess(process);

  assert.equal(result.pid, process.pid);
  assert.equal(result.name, process.name);
  assert.equal(result.command, process.command);
  assert.equal(result.port, process.port);
});
