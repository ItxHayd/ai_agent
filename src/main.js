#!/usr/bin/env node

import "dotenv/config";
import OpenAI from "openai";
import chalk from "chalk";

import { runAgent } from "../agent/runAgent.js";
import { addApiKey, modelSelect } from "./utilFunctions.js";

const MODEL = "laguna-xs-2.1:free";

async function main() {
  const flag = process.argv[2];
  const prompt = process.argv.slice(3).join(" ");

  const baseURL =
    process.env.OPENROUTER_BASE_URL ??
    "https://openrouter.ai/api/v1";

  const apiKeys = Object.keys(process.env)
    .filter((key) => key.startsWith("OPENROUTER_API_KEY"))
    .map((key) => process.env[key])
    .filter(Boolean);

  if (!apiKeys.length) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  const clients = apiKeys.map(
    (key) => new OpenAI({ apiKey: key, baseURL })
  );

  
  if (flag === "-key") return addApiKey();
  if (flag === "-M") return modelSelect();

  
  if (flag === "-c") {
    return runAgent({
      clients,
      model: MODEL,
      initialPrompt: prompt,
    });
  }

  // default fallback = agent anyway
  return runAgent({
    clients,
    model: MODEL,
    initialPrompt: prompt,
  });
}

main().catch((err) => {
  console.error(chalk.red("✖ Fatal: ") + err.message);
  process.exit(1);
});