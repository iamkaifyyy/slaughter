
import { select, confirm } from "@inquirer/prompts";

import { scanListeningPorts } from "./port-scanner.js";
import { categorizeProcesses } from "./classifier.js";
import { killPort } from "./port-killer.js";

// Groups processes according to their category.
export function groupProcesses(processes) {
  return processes.reduce((groups, process) => {
    if (!groups[process.category]) {
      groups[process.category] = [];
    }

    groups[process.category].push(process);

    return groups;
  }, {});
}

// Displays the application header.
function printHeader(output) {
  output.clear();

  output.log("");
  output.log("================================");
  output.log("          SLAUGHTER");
  output.log("     Local Port Manager");
  output.log("================================");
  output.log("");
}

// Displays selected process information.
function printProcessDetails(process, output) {
  output.log("");
  output.log("--------------------------------");
  output.log("       PROCESS DETAILS");
  output.log("--------------------------------");
  output.log(`Port:     ${process.port}`);
  output.log(`PID:      ${process.pid}`);
  output.log(`Name:     ${process.name}`);
  output.log(`Category: ${process.category}`);
  output.log(`Command:  ${process.command}`);
  output.log("--------------------------------");
  output.log("");
}

// Main CLI workflow.
//
// Dependencies can be replaced during automated testing.
export async function runCli(dependencies = {}) {
  const scan = dependencies.scanListeningPorts ?? scanListeningPorts;
  const categorize = dependencies.categorizeProcesses ?? categorizeProcesses;
  const terminate = dependencies.killPort ?? killPort;

  const askSelect = dependencies.select ?? select;
  const askConfirm = dependencies.confirm ?? confirm;

  const output = dependencies.output ?? console;

  printHeader(output);

  output.log("Scanning listening ports...\n");

  // STEP 1: Scan listening ports.
  let scannedProcesses;

  try {
    scannedProcesses = scan();
  } catch (error) {
    output.error("\nUnable to scan ports:", error.message);
    return 1;
  }

  // STEP 2: Check whether anything was found.
  if (scannedProcesses.length === 0) {
    output.log("No listening processes found.");
    return 0;
  }

  // STEP 3: Categorize processes.
  const categorizedProcesses = categorize(scannedProcesses);

  const safeProcesses = categorizedProcesses.filter(
    (item) => item.safeToTerminate
  );

  const protectedProcesses = categorizedProcesses.filter(
    (item) => !item.safeToTerminate
  );

  output.log(
    `Found ${scannedProcesses.length} listening process entries.`
  );

  output.log(
    `Eligible for selection: ${safeProcesses.length}`
  );

  output.log(
    `Protected / unknown: ${protectedProcesses.length}`
  );

  // STEP 4: Stop if no safe processes exist.
  if (safeProcesses.length === 0) {
    output.log("\nNo eligible development processes found.");

    if (protectedProcesses.length > 0) {
      output.log(
        "\nProcesses were found, but they are protected or unknown."
      );

      output.log(
        "Slaughter will not offer them for termination."
      );
    }

    return 0;
  }

  // STEP 5: Group safe processes.
  const grouped = groupProcesses(safeProcesses);

  const categories = Object.keys(grouped);

  // STEP 6: Ask user to select a category.
  const selectedCategory = await askSelect({
    message: "Select a process category:",
    choices: [
      ...categories.map((category) => ({
        name: `${category} (${grouped[category].length})`,
        value: category
      })),
      {
        name: "Exit",
        value: "exit"
      }
    ]
  });

  if (selectedCategory === "exit") {
    output.log("\nExiting Slaughter.");
    return 0;
  }

  const categoryProcesses = grouped[selectedCategory];

  // STEP 7: Ask user to select a process.
  const selectedProcess = await askSelect({
    message: "Select a process to inspect:",
    choices: [
      ...categoryProcesses.map((item) => ({
        name: `Port ${item.port} | ${item.name} | PID ${item.pid}`,
        value: item
      })),
      {
        name: "Go back / Exit",
        value: null
      }
    ]
  });

  if (!selectedProcess) {
    output.log("\nOperation cancelled.");
    return 0;
  }

  // STEP 8: Display process details.
  printProcessDetails(selectedProcess, output);

  // STEP 9: Ask for confirmation.
  const shouldTerminate = await askConfirm({
    message: `Send SIGTERM to PID ${selectedProcess.pid} on port ${selectedProcess.port}?`,
    default: false
  });

  if (!shouldTerminate) {
    output.log(
      "\nTermination cancelled. Nothing was killed."
    );

    return 0;
  }

  // STEP 10: Terminate selected process.
  output.log("\nSending SIGTERM...\n");

  try {
    const result = await terminate(selectedProcess.port, {
      pid: selectedProcess.pid
    });

    if (result.success && result.released) {
      output.log("SUCCESS:", result.message);

      output.log(
        `Port ${result.port} has been released.`
      );
    } else {
      output.log("TERMINATION NOT CONFIRMED:");
      output.log(result.message);
    }
  } catch (error) {
    output.error(
      "Termination failed:",
      error.message
    );

    return 1;
  }

  return 0;
}
