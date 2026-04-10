import dotenv from 'dotenv';
import { Agent } from "@mariozechner/pi-agent-core";
import { getModel } from "@mariozechner/pi-ai";
import { Type } from "@sinclair/typebox";
import fs from "fs/promises";
import path from "path";

dotenv.config();

const listFilesTool = {
  name: "list_files",
  label: "List Files",
  description: "List all files in the ./analyse directory",
  parameters: Type.Object({}),
  execute: async (toolCallId) => {
    const analyseDir = path.join(process.cwd(), "analyse");
    const files = await fs.readdir(analyseDir, { recursive: true });

    return {
      content: [{
        type: "text",
        text: `Found ${files.length} files:\n${files.join("\n")}`
      }],
      details: { count: files.length, files: files },
    };
  },
};

const readFileTool = {
  name: "read_file",
  label: "Read File",
  description: "Read a file's contents",
  parameters: Type.Object({
    path: Type.String({ description: "File path" }),
  }),
  execute: async (toolCallId, params, signal, onUpdate) => {
    const content = await fs.readFile(params.path, "utf-8");

    // Optional: stream progress
    onUpdate?.({ content: [{ type: "text", text: "Reading..." }], details: {} });

    return {
      content: [{ type: "text", text: content }],
      details: { path: params.path, size: content.length },
    };
  },
};

const writeMermaidFileTool = {
  name: "write_mermaid_file",
  label: "Write Mermaid File",
  description: "Extract mermaid diagram from text and write it to a file",
  parameters: Type.Object({
    mermaidContent: Type.String({ description: "The mermaid diagram content" }),
    filename: Type.String({ description: "Output filename (e.g., 'm.mmd')" }),
  }),
  execute: async (toolCallId, params) => {
    const mermaidRegex = /```mermaid\n([\s\S]*?)\n```/;
    let content = params.mermaidContent;

    const match = content.match(mermaidRegex);
    if (match) {
      content = match[1];
    }

    const filePath = path.join(process.cwd(), params.filename);
    await fs.writeFile(filePath, content, "utf-8");

    return {
      content: [{
        type: "text",
        text: `✓ Mermaid diagram written to ${params.filename} (${content.length} characters)`
      }],
      details: { filename: params.filename, size: content.length, path: filePath },
    };
  },
};



const agent = new Agent({
	initialState: {
		systemPrompt: "You are a helpful assistant. Your goal is to create a mermaid flow chart file that describes the the behaviour of the source code in the given folder. Don't create too many nodes.",
		model: getModel("anthropic", "claude-sonnet-4-6"),
		tools: [listFilesTool, readFileTool, writeMermaidFileTool],
	},
	beforeToolCall: async ({ toolCall, args, context }) => {
		console.log(`> Calling tool: ${toolCall.name} with args:`, args);
	},
});

await agent.prompt({ role: "user", content: "Analyse the code in the ./analyse folder. Write the mermaid file in chart.mmd." });

// console.log(agent.state.messages[agent.state.messages.length - 1].content);
