
import { spawnSync } from "node:child_process";

function getProcessCommand(pid) {
  const result = spawnSync(
    "ps",
    ["-p", String(pid), "-o", "command="],
    { encoding: "utf8" }
  );

  if (result.error || result.status !== 0) {
    return "";
  }

  return result.stdout?.trim() || "";
}

export function getProcessStartTime(pid) {
  const result = spawnSync(
    "ps",
    ["-p", String(pid), "-o", "lstart="],
    { encoding: "utf8" }
  );

  if (result.error || result.status !== 0) {
    return null;
  }

  return result.stdout?.trim() || null;
}

export function hasSameProcessIdentity(expected, actual) {
  if (!expected || !actual) {
    return false;
  }

  return (
    expected.pid === actual.pid &&
    typeof expected.command === "string" &&
    expected.command.length > 0 &&
    expected.command === actual.command &&
    typeof expected.startTime === "string" &&
    expected.startTime.length > 0 &&
    expected.startTime === actual.startTime
  );
}

export function scanListeningPorts() {
  const result = spawnSync(
    "lsof",
    ["-nP", "-iTCP", "-sTCP:LISTEN", "-Fpcn"],
    { encoding: "utf8" }
  );

  if (result.error) {
    throw new Error(
      `Unable to run lsof: ${result.error.message}`
    );
  }

  if (result.status !== 0 && !result.stdout) {
    return [];
  }

  const processes = new Map();

  let currentProcess = null;

  for (const line of result.stdout.split("\n")) {
    if (line.startsWith("p")) {
      const pid = Number(line.slice(1));

      currentProcess = {
        pid,
        name: "",
        ports: new Set()
      };

      processes.set(pid, currentProcess);
    }

    if (!currentProcess) continue;

    if (line.startsWith("c")) {
      currentProcess.name = line.slice(1);
    }

    if (line.startsWith("n")) {
      const address = line.slice(1);
      const match = address.match(/:(\d+)$/);

      if (match) {
        currentProcess.ports.add(Number(match[1]));
      }
    }
  }

  const results = [];

  for (const process of processes.values()) {
    const command = getProcessCommand(process.pid);
    const startTime = getProcessStartTime(process.pid);

    for (const port of process.ports) {
      results.push({
        pid: process.pid,
        name: process.name,
        command,
        startTime,
        port
      });
    }
  }

  return results;
}
