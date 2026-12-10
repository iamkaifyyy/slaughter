
import test from "node:test";
import assert from "node:assert/strict";

import { runCli } from "../src/cli.js";

// Fake output so tests don't flood the terminal.
function createOutput() {
  const messages = [];

  return {
    messages,

    clear() {},

    log(...args) {
      messages.push(args.join(" "));
    },

    error(...args) {
      messages.push(args.join(" "));
    }
  };
}

// Reusable development process.
const backendProcess = {
  pid: 1234,
  name: "node",
  command: "node server.js",
  port: 3000,
  category: "Backend / API",
  safeToTerminate: true
};

// Reusable protected process.
const databaseProcess = {
  pid: 5678,
  name: "redis-server",
  command: "redis-server",
  port: 6379,
  category: "Database",
  safeToTerminate: false
};

// Test 1: No listening processes.
test("handles an empty process list", async () => {
  const output = createOutput();

  let selectCalled = false;

  const exitCode = await runCli({
    scanListeningPorts: () => [],
    output,

    select: async () => {
      selectCalled = true;
    }
  });

  assert.equal(exitCode, 0);
  assert.equal(selectCalled, false);

  assert.ok(
    output.messages.some((message) =>
      message.includes("No listening processes found")
    )
  );
});

// Test 2: Scanner error.
test("handles port scanning errors", async () => {
  const output = createOutput();

  const exitCode = await runCli({
    scanListeningPorts: () => {
      throw new Error("lsof unavailable");
    },
    output
  });

  assert.equal(exitCode, 1);

  assert.ok(
    output.messages.some((message) =>
      message.includes("Unable to scan ports")
    )
  );
});

// Test 3: Only protected processes exist.
test("does not offer protected processes for termination", async () => {
  const output = createOutput();

  let selectCalled = false;

  const exitCode = await runCli({
    scanListeningPorts: () => [databaseProcess],

    categorizeProcesses: (processes) =>
      processes.map((process) => process),

    output,

    select: async () => {
      selectCalled = true;
    }
  });

  assert.equal(exitCode, 0);
  assert.equal(selectCalled, false);

  assert.ok(
    output.messages.some((message) =>
      message.includes("No eligible development processes found")
    )
  );
});

// Test 4: User chooses Exit.
test("exits when the user selects Exit", async () => {
  const output = createOutput();

  let selectCalls = 0;

  const exitCode = await runCli({
    scanListeningPorts: () => [backendProcess],

    categorizeProcesses: (processes) =>
      processes.map((process) => process),

    output,

    select: async () => {
      selectCalls++;
      return "exit";
    }
  });

  assert.equal(exitCode, 0);
  assert.equal(selectCalls, 1);

  assert.ok(
    output.messages.some((message) =>
      message.includes("Exiting Slaughter")
    )
  );
});

// Test 5: User cancels process selection.
test("handles process selection cancellation", async () => {
  const output = createOutput();

  let selectCalls = 0;
  let confirmCalled = false;

  const exitCode = await runCli({
    scanListeningPorts: () => [backendProcess],

    categorizeProcesses: (processes) =>
      processes.map((process) => process),

    output,

    select: async () => {
      selectCalls++;

      if (selectCalls === 1) {
        return "Backend / API";
      }

      return null;
    },

    confirm: async () => {
      confirmCalled = true;
      return true;
    }
  });

  assert.equal(exitCode, 0);
  assert.equal(confirmCalled, false);
  assert.equal(selectCalls, 2);

  assert.ok(
    output.messages.some((message) =>
      message.includes("Operation cancelled")
    )
  );
});

// Test 6: User rejects termination.
test("does not terminate when confirmation is rejected", async () => {
  const output = createOutput();

  let killCalled = false;

  const exitCode = await runCli({
    scanListeningPorts: () => [backendProcess],

    categorizeProcesses: (processes) =>
      processes.map((process) => process),

    output,

    select: async (options) => {
      if (options.message.includes("category")) {
        return "Backend / API";
      }

      return backendProcess;
    },

    confirm: async () => false,

    killPort: async () => {
      killCalled = true;
    }
  });

  assert.equal(exitCode, 0);
  assert.equal(killCalled, false);

  assert.ok(
    output.messages.some((message) =>
      message.includes("Termination cancelled")
    )
  );
});

// Test 7: Successful termination.
test("terminates the selected process after confirmation", async () => {
  const output = createOutput();

  let receivedPort;
  let receivedOptions;

  const exitCode = await runCli({
    scanListeningPorts: () => [backendProcess],

    categorizeProcesses: (processes) =>
      processes.map((process) => process),

    output,

    select: async (options) => {
      if (options.message.includes("category")) {
        return "Backend / API";
      }

      return backendProcess;
    },

    confirm: async () => true,

    killPort: async (port, options) => {
      receivedPort = port;
      receivedOptions = options;

      return {
        success: true,
        released: true,
        port,
        pid: options.pid,
        message: "Process stopped successfully."
      };
    }
  });

  assert.equal(exitCode, 0);
  assert.equal(receivedPort, 3000);
  assert.equal(receivedOptions.pid, 1234);

  assert.ok(
    output.messages.some((message) =>
      message.includes("SUCCESS")
    )
  );
});

// Test 8: Termination returns an unsuccessful result.
test("handles an unconfirmed termination result", async () => {
  const output = createOutput();

  const exitCode = await runCli({
    scanListeningPorts: () => [backendProcess],

    categorizeProcesses: (processes) =>
      processes.map((process) => process),

    output,

    select: async (options) =>
      options.message.includes("category")
        ? "Backend / API"
        : backendProcess,

    confirm: async () => true,

    killPort: async () => ({
      success: false,
      released: false,
      message: "Process did not release the port."
    })
  });

  assert.equal(exitCode, 0);

  assert.ok(
    output.messages.some((message) =>
      message.includes("TERMINATION NOT CONFIRMED")
    )
  );
});

// Test 9: Termination throws an error.
test("handles termination exceptions", async () => {
  const output = createOutput();

  const exitCode = await runCli({
    scanListeningPorts: () => [backendProcess],

    categorizeProcesses: (processes) =>
      processes.map((process) => process),

    output,

    select: async (options) =>
      options.message.includes("category")
        ? "Backend / API"
        : backendProcess,

    confirm: async () => true,

    killPort: async () => {
      throw new Error("Permission denied");
    }
  });

  assert.equal(exitCode, 1);

  assert.ok(
    output.messages.some((message) =>
      message.includes("Termination failed")
    )
  );
});
