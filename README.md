# Slaughter

> **Status: phase 1 completed** — Core port scanning, process classification, safe termination, and interactive CLI are implemented; the project is still under active development.

A local port manager for detecting and safely terminating processes occupying development ports.

## Features Implemented So Far

- **Listening TCP Port Scanner (`src/port-scanner.js`)**
  - Scans active TCP `LISTEN` ports using `lsof` (`-nP -iTCP -sTCP:LISTEN -Fpcn`).
  - Resolves each process's full command and start time (`ps -o command=` / `ps -o lstart=`).
  - Provides `hasSameProcessIdentity` and `getProcessStartTime` to guard against PID reuse.
- **Process Classifier (`src/classifier.js`)**
  - Categorizes listening processes into:
    - `Frontend / Development`
    - `Backend / API`
    - `Mobile Development`
    - `Database`
    - `Docker`
    - `Other / Unknown`
  - Marks `safeToTerminate` only for non-protected `Frontend / Development`, `Backend / API`, and `Mobile Development` processes, protecting system and desktop processes (e.g., `launchd`, `windowserver`, `controlcenter`, `rapportd`, `electron`, `com.docker`, `figma_agent`, `antigravity`).
- **Safe Port Terminator (`src/port-killer.js`)**
  - Validates port numbers (`1–65535`) and PIDs.
  - Re-verifies process identity (`pid`, `command`, `startTime`) right before sending `SIGTERM`.
  - Polls until the port is released or the timeout (`3000ms` default) expires.
- **Interactive CLI (`cli.js`, `src/cli.js`)**
  - Scans listening ports, filters to eligible development processes, and groups them by category.
  - Prompts for category selection, target port selection, and explicit confirmation via `@inquirer/prompts` before sending `SIGTERM`.
- **Programmatic API (`index.js`)**
  - Exports `scanListeningPorts`, `classifyProcess`, `categorizeProcesses`, `killPort`, and `validatePort`.

## Requirements

- **Node.js** `>= 20`
- **macOS / POSIX** environment with `lsof` and `ps` available

## Getting Started

```bash
npm install
```

### Run the Interactive CLI

```bash
npm start
```

Or run directly:

```bash
node cli.js
```

### Run Tests

```bash
npm test
```

## Project Structure

```text
.
├── cli.js                  # CLI entry point
├── index.js                # Public module exports
├── package.json
├── src/
│   ├── classifier.js       # Process categorization & safety rules
│   ├── cli.js              # Interactive CLI workflow
│   ├── port-killer.js      # Safe SIGTERM termination & port release polling
│   └── port-scanner.js     # lsof/ps port & process identity scanner
└── tests/                  # Unit, CLI, and smoke tests (node --test)
```
