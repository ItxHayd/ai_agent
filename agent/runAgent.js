import OpenAI from "openai";
import {
  printBanner,
  printToolCall,
  print429Warning,
  printAnswer,
  NeonSpinner,
  neon,
  sleep,
} from "../ui.js";

import tools from "./tools.js";
import { handleToolCalls } from "./toolHandlers.js";
import { input } from "@inquirer/prompts";

async function callWithFallback(clients, model, messages, tools) {
  for (let attempt = 0; attempt < clients.length; attempt++) {
    try {
      return await clients[attempt].chat.completions.create({
        model,
        messages,
        tools,
      });
    } catch (err) {
      const is429 =
        err?.status === 429 ||
        err?.response?.status === 429 ||
        String(err?.message).includes("429");

      if (is429 && attempt < clients.length - 1) {
        const retryAfter = parseInt(
          err?.response?.headers?.get?.("retry-after") ?? "3",
          10
        );

        await print429Warning(retryAfter * 1000);
        continue;
      }

      throw err;
    }
  }
}

export async function runAgent({ clients, model, initialPrompt }) {
  let prompt = initialPrompt;

  if (!prompt) {
    printBanner();
    await sleep(1500);

    prompt = await input({
      message: `${neon.cyan("◈")}  What should I do?`,
    });
  }

  const messages = [{ role: "user", content: prompt }];
  const spinner = new NeonSpinner();
  let step = 0;

  while (true) {
    step++;
    spinner.start(`Thinking step ${step}`);

    let response;

    try {
      response = await callWithFallback(clients, model, messages, tools);
    } catch (err) {
      spinner.fail(`API error: ${err.message}`);
      process.exit(1);
    }

    const message = response.choices?.[0]?.message;

    if (!message) {
      spinner.fail("No response");
      break;
    }

    messages.push(message);

    const toolCalls = message.tool_calls;

    if (!toolCalls?.length) {
      spinner.stop();
      printAnswer(message.content ?? "(no content)");
      break;
    }

    spinner.stop();

    for (const tc of toolCalls) {
      const args = JSON.parse(tc.function.arguments ?? "{}");
      printToolCall(tc.function.name, args);
    }

    spinner.start("Running tools");

    await handleToolCalls(toolCalls, messages, spinner);

    spinner.succeed(`${toolCalls.length} tools completed`);
  }
}