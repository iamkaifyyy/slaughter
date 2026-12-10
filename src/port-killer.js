
import {
  scanListeningPorts,
  getProcessStartTime,
  hasSameProcessIdentity
} from "./port-scanner.js";

import { classifyProcess } from "./classifier.js";

export function validatePort(port) {
  const value = Number(port);

  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 65535
  );
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function killPort(port, options = {}) {
  port = Number(port);

  if (!validatePort(port)) {
    throw new Error("Invalid port number.");
  }

  const {
    pid,
    timeoutMs = 3000,
    pollIntervalMs = 100
  } = options;

  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error("A valid PID is required.");
  }

  const initialScan = scanListeningPorts();

  const selectedProcess = initialScan.find(
    (item) => item.port === port && item.pid === pid
  );

  if (!selectedProcess) {
    return {
      success: false,
      message: `PID ${pid} is not using port ${port}.`
    };
  }

  if (!selectedProcess.startTime) {
    return {
      success: false,
      message: "Unable to verify process identity. Termination cancelled."
    };
  }

  const classified = classifyProcess(selectedProcess);

  if (!classified.safeToTerminate) {
    return {
      success: false,
      message: `Process ${pid} is protected or not recognized as a development process.`
    };
  }

  const latestScan = scanListeningPorts();

  const currentProcess = latestScan.find(
    (item) => item.port === port && item.pid === pid
  );

  if (!currentProcess) {
    return {
      success: false,
      message: "Process changed or stopped before termination."
    };
  }

  if (!hasSameProcessIdentity(selectedProcess, currentProcess)) {
    return {
      success: false,
      message: "Process identity changed. Termination cancelled."
    };
  }

  // Final identity check immediately before sending SIGTERM.
  const finalStartTime = getProcessStartTime(pid);

  if (finalStartTime !== selectedProcess.startTime) {
    return {
      success: false,
      message: "Process identity changed before termination. Termination cancelled."
    };
  }

  try {
    process.kill(pid, "SIGTERM");
  } catch (error) {
    return {
      success: false,
      message: error.message,
      error: error.code
    };
  }

  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const remaining = scanListeningPorts().some(
      (item) => item.port === port && item.pid === pid
    );

    if (!remaining) {
      return {
        success: true,
        port,
        pid,
        signal: "SIGTERM",
        released: true,
        message: `Process ${pid} stopped listening on port ${port}.`
      };
    }

    await wait(pollIntervalMs);
  }

  return {
    success: false,
    port,
    pid,
    signal: "SIGTERM",
    released: false,
    message: "SIGTERM was sent, but the process did not release the port within the timeout."
  };
}
