#!/usr/bin/env node

/**
 * ADA - Multimodal AI Agent
 * Cross-Platform Local Computer Setup & Launcher
 * Works on Windows, macOS, and Linux
 */

import fs from "fs";
import path from "path";
import { execSync, spawn } from "child_process";
import readline from "readline";
import os from "os";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Terminal Colors
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const GREEN = "\x1b[32m";
const CYAN = "\x1b[36m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";
const MAGENTA = "\x1b[35m";

function log(msg = "") {
  console.log(msg);
}

function info(msg) {
  console.log(`${CYAN}${BOLD}[INFO]${RESET} ${msg}`);
}

function success(msg) {
  console.log(`${GREEN}${BOLD}[SUCCESS]${RESET} ${msg}`);
}

function warn(msg) {
  console.log(`${YELLOW}${BOLD}[WARNING]${RESET} ${msg}`);
}

function error(msg) {
  console.log(`${RED}${BOLD}[ERROR]${RESET} ${msg}`);
}

function ask(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) =>
    rl.question(query, (ans) => {
      rl.close();
      resolve(ans.trim());
    })
  );
}

function openBrowser(url) {
  const start =
    process.platform === "darwin"
      ? "open"
      : process.platform === "win32"
      ? "start"
      : "xdg-open";
  try {
    execSync(`${start} ${url}`);
  } catch (e) {
    // Silently ignore if browser auto-open fails
  }
}

async function runSetup() {
  log();
  log(`${MAGENTA}${BOLD}======================================================${RESET}`);
  log(`${CYAN}${BOLD}           ADA - MULTIMODAL AI AGENT                  ${RESET}`);
  log(`${MAGENTA}${BOLD}     Local Computer Setup & One-Click Launcher        ${RESET}`);
  log(`${MAGENTA}${BOLD}======================================================${RESET}`);
  log();

  // 1. Check Node.js version
  info("Verifying Node.js environment...");
  const nodeVersion = process.versions.node;
  const major = parseInt(nodeVersion.split(".")[0], 10);
  if (major < 18) {
    error(`Node.js 18 or higher is required. You are using Node.js ${nodeVersion}.`);
    error("Please download the latest LTS release from: https://nodejs.org/");
    process.exit(1);
  }
  success(`Node.js v${nodeVersion} detected (${os.platform()} ${os.arch()}).`);

  // 2. Ensure data directory for lifelong memory exists
  const dataDir = path.join(__dirname, "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
    success("Created local memory storage directory (./data).");
  }

  // 3. Setup .env file
  info("Checking configuration file (.env)...");
  const envPath = path.join(__dirname, ".env");
  const envExamplePath = path.join(__dirname, ".env.example");
  let apiKey = "";

  if (fs.existsSync(envPath)) {
    const currentEnv = fs.readFileSync(envPath, "utf-8");
    const match = currentEnv.match(/GEMINI_API_KEY=["']?([^"'\r\n]+)["']?/);
    if (match && match[1] && match[1] !== "MY_GEMINI_API_KEY") {
      apiKey = match[1];
      success("Found existing GEMINI_API_KEY in .env.");
    }
  }

  if (!apiKey) {
    warn("No valid GEMINI_API_KEY configured in .env yet.");
    log();
    log(`  To talk with Ada, you need a free Gemini API key.`);
    log(`  Get your free key here: ${CYAN}https://aistudio.google.com/app/apikey${RESET}`);
    log();

    const inputKey = await ask(`${BOLD}Paste your GEMINI_API_KEY (or press Enter to set it later): ${RESET}`);
    
    let envContent = "";
    if (fs.existsSync(envExamplePath)) {
      envContent = fs.readFileSync(envExamplePath, "utf-8");
    } else {
      envContent = "GEMINI_API_KEY=\"MY_GEMINI_API_KEY\"\nPORT=3000\n";
    }

    if (inputKey) {
      apiKey = inputKey;
      envContent = envContent.replace(/GEMINI_API_KEY=.*/g, `GEMINI_API_KEY="${inputKey}"`);
      if (!envContent.includes("GEMINI_API_KEY=")) {
        envContent += `\nGEMINI_API_KEY="${inputKey}"\n`;
      }
      fs.writeFileSync(envPath, envContent, "utf-8");
      success("Saved your GEMINI_API_KEY to .env.");
    } else {
      if (!fs.existsSync(envPath)) {
        fs.copyFileSync(envExamplePath, envPath);
      }
      warn("Created .env with placeholder. Please edit .env before starting voice mode.");
    }
  }

  // 4. Check dependencies (node_modules)
  info("Checking npm dependencies...");
  const nodeModulesPath = path.join(__dirname, "node_modules");
  if (!fs.existsSync(nodeModulesPath)) {
    log(`${YELLOW}node_modules not found. Running npm install...${RESET}`);
    try {
      execSync("npm install", { stdio: "inherit", cwd: __dirname });
      success("Dependencies installed successfully.");
    } catch (err) {
      error("Failed to install npm dependencies. Please run 'npm install' manually.");
      process.exit(1);
    }
  } else {
    success("Dependencies are already installed.");
  }

  // 5. Playwright Browser Setup (for autonomous browser agent)
  info("Checking Playwright browser binaries for autonomous browsing...");
  try {
    log(`${CYAN}Ensuring Playwright Chromium is installed for website control...${RESET}`);
    execSync("npx playwright install chromium", { stdio: "inherit", cwd: __dirname });
    success("Playwright Chromium browser is ready.");
  } catch (pwErr) {
    warn("Could not auto-install Playwright browser. You can install it later with: npx playwright install chromium");
  }

  // 6. Launch Ada!
  log();
  success("Setup completed successfully! Ada is ready to run.");
  log();

  const isAutoRun = process.argv.includes("--run") || process.argv.includes("-y");
  let shouldRun = isAutoRun;

  if (!shouldRun) {
    const runAns = await ask(`${BOLD}Would you like to start Ada now? [Y/n]: ${RESET}`);
    shouldRun = runAns === "" || runAns.toLowerCase().startsWith("y");
  }

  if (shouldRun) {
    log();
    info(`Starting Ada Fullstack Server on ${CYAN}http://localhost:3000${RESET}...`);
    log(`${YELLOW}Press Ctrl+C in this terminal at any time to stop Ada.${RESET}`);
    log();

    // Spawn dev server
    const serverProcess = spawn("npm", ["run", "dev"], {
      cwd: __dirname,
      stdio: "inherit",
      shell: true,
      env: { ...process.env, PORT: "3000" }
    });

    // Wait 2.5 seconds then open the browser
    setTimeout(() => {
      openBrowser("http://localhost:3000");
    }, 2500);

    serverProcess.on("close", (code) => {
      log();
      info(`Ada server stopped (exit code: ${code}). Goodbye!`);
    });

    process.on("SIGINT", () => {
      serverProcess.kill("SIGINT");
      process.exit(0);
    });
  } else {
    log();
    log(`${GREEN}${BOLD}You can start Ada whenever you are ready by running:${RESET}`);
    log(`  ${CYAN}npm run dev${RESET}`);
    log(`  or simply run ${CYAN}node setup.js${RESET}`);
    log();
  }
}

runSetup().catch((err) => {
  error(`Setup encountered an unhandled error: ${err.message}`);
  process.exit(1);
});
