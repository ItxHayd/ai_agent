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

async function callWithFallback(clients, model, messages, tools, state) {
  for (let i = 0; i < clients.length; i++) {
    const idx = (state.lastGoodIndex + i) % clients.length;

    try {
      const result = await clients[idx].chat.completions.create({
        model,
        messages,
        tools,
      });

      state.lastGoodIndex = idx; // remember what worked, resume here next time
      return result;
    } catch (err) {
      const is429 =
        err?.status === 429 ||
        err?.response?.status === 429 ||
        String(err?.message).includes("429");

      if (is429 && i < clients.length - 1) {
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

  const MAX_STEPS = 10;

  // persists across all steps so we don't retry dead keys every time
  const fallbackState = { lastGoodIndex: 0 };

  while (step < MAX_STEPS) {
    step++;
    spinner.start(`Thinking step ${step}`);

    let response;

    try {
      response = await callWithFallback(
        clients,
        model,
        messages,
        tools,
        fallbackState
      );
    } catch (err) {
      spinner.fail(`API error: ${err.message}`);
      process.exit(1);
    }

    const message = response.choices?.[0]?.message;

    if (!message) {
      spinner.fail("No response from model");
      break;
    }

    messages.push(message);

    const toolCalls = message.tool_calls;

    // =========================
    // TOOL CALL PATH
    // =========================
    if (toolCalls?.length) {
      spinner.stop();

      for (const tc of toolCalls) {
        let args = {};

        try {
          args = JSON.parse(tc.function.arguments || "{}");
        } catch {
          args = {};
        }

        printToolCall(tc.function.name, args);
      }

      spinner.start("Running tools");

      await handleToolCalls(toolCalls, messages, spinner);

      spinner.succeed(`${toolCalls.length} tools completed`);

      continue;
    }

    // =========================
    // FINAL ANSWER PATH
    // =========================
    spinner.stop();

    printAnswer(message.content ?? "(no content)");

    break;
  }

  if (step >= MAX_STEPS) {
    printAnswer("Stopped: max steps reached (possible loop).");
  }
}