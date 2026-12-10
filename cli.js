#!/usr/bin/env node

import { runCli } from "./src/cli.js";

runCli()
  .then((exitCode) => {
    if (exitCode !== 0) {
      process.exitCode = exitCode;
    }
  })
  .catch((error) => {
    if (error.name === "ExitPromptError") {
      console.log("\nOperation cancelled.");
      return;
    }

    console.error("\nUnexpected error:", error.message);
    process.exitCode = 1;
  });
