import { select, input, confirm} from "@inquirer/prompts";
import { neon } from "../ui.js";


import fs from "fs";
import { execSync } from "child_process";

function getNextKeyIndex() {
  let index = 1;

  while (true) {
    const keyName = (index === 1)
    ? "OPENROUTER_API_KEY": `OPENROUTER_API_KEY_${index}`;
    
    if (!process.env[keyName]) {
      return { keyName, index };
    }

    index++;
  }
}

export async function addApiKey() {
  console.log("\n🔐 API Key Setup. You can add multiple they would be used as Backup.Enter on a Empty field to Exit.\n");

  const apiKey = await input({
    message: `${neon.cyan("◈")}  ${neon.white("Enter Your Api Key:")}`,
    validate: (value) => {
      if (!value) return "API key cannot be empty";
      return true;
    },
  });

  const saveToEnv = await confirm({
    message: `${neon.cyan("◈")}  ${neon.white("Save API key to system environment (setx)?")}`,
    default: true,
  });

  // 1. runtime env (current session)
    const { keyName } = getNextKeyIndex();
    process.env[keyName] = apiKey;

  // 2. system env (Windows)
  if (saveToEnv) {
    try {
       execSync(`setx ${keyName} "${apiKey}"`);
       console.log(`✔ Saved as ${keyName}`);
    } catch (err) {
      console.log("✖ Failed to save system env:", err.message);
    }
  }
}

export async function modelSelect(){
    MODEL = await select({
        message: `${neon.cyan("◈")}  ${neon.white("Select a model")}`,
            choices: [
            {
                name: "GPT-5.5",
                value: "gpt-5.5",
            },
            {
                name: "GPT-5",
                value: "gpt-5",
            },
            {
                name: "GPT-4.1",
                value: "gpt-4.1",
            },
            ],
    });
}
