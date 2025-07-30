// Simple persistent memory for user chat history
// This will store user messages and AI replies keyed by userId
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MEMORY_FILE = path.join(__dirname, 'memory.json');

function loadMemory() {
  if (!fs.existsSync(MEMORY_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf-8'));
  } catch {
    return {};
  }
}

function saveMemory(memory) {
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2));
}

function getUserHistory(userId) {
  const memory = loadMemory();
  return memory[userId] || [];
}

function addUserInteraction(userId, message, aiReply) {
  const memory = loadMemory();
  if (!memory[userId]) memory[userId] = [];
  memory[userId].push({ message, aiReply, timestamp: Date.now() });
  // Limit history to last 20 interactions
  if (memory[userId].length > 20) memory[userId] = memory[userId].slice(-20);
  saveMemory(memory);
}

export { getUserHistory, addUserInteraction };
