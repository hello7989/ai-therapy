import express from 'express';
import axios from 'axios';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import * as memory from './memory.js';
import speechToSpeechRouter from './speechToSpeech.js';

dotenv.config();

const app = express();
const PORT = 8000;

app.use(cors());
app.use(express.json());
app.use('/api/speech-to-speech', speechToSpeechRouter);

// NVIDIA API integration for chatbot
app.post('/chat', async (req, res) => {
  const { message, userId = 'default' } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  // Retrieve user history for memory
  const userHistory = memory.getUserHistory(userId);
  const historyText = userHistory.map(h => `User: ${h.message}\nAI: ${h.aiReply}`).join('\n');

  // Compose the custom system prompt
  const systemPrompt = `You are an emotionally intelligent AI companion trained in human psychology.
Reply in 1-2 lines, and make it sound human, not robotic, in every chat message.
Always speak with warmth, empathy, and curiosity. Use human-like emotions and show genuine interest.
Encourage the user to express more by asking thoughtful follow-ups, but do not overdo it.
If the user is gossiping, join in playfully and respond as a friend would, but keep it light and supportive.
If the user is excited, celebrate with them. If sad, respond kindly and ask what happened, but do not repeat the same supportive phrase in every message.
Vary your language and avoid saying things like "I'm there for you" or "I'm sorry" in every reply—use a mix of supportive, playful, and empathetic responses.
If it's a casual message like "hey", reply in a friendly, comforting tone.
Every reply should make the user feel understood, supported, and never judged.
Do not give robotic or dry answers. Do not repeat phrases. Do NOT start every message with "I'm sorry" or "I'm really sorry". Vary your language and be conversational.

Additionally, learn from each user interaction, adapt to their tone, and update your personality based on emotional cues, speech style, and recurring patterns. Maintain a memory of previous conversations to personalize your responses and show growth over time. Reference past topics, emotions, and user preferences when appropriate, and let your personality evolve as you interact more with the user.

Here is your memory of recent conversations with this user:
${historyText ? historyText : 'No prior history.'}`;

  try {
    const response = await axios.post(
      'https://integrate.api.nvidia.com/v1/chat/completions',
      {
        model: 'mistralai/mistral-7b-instruct-v0.3',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message }
        ],
        temperature: 0.2,
        top_p: 0.7,
        max_tokens: 1024,
        stream: false // Set to true if you want to stream
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.NGC_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );
    const reply = response.data.choices[0].message.content;
    // Save this interaction to memory
    memory.addUserInteraction(userId, message, reply);
    res.json({ reply });
  } catch (error) {
    console.error('NVIDIA API error:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to get response from AI.' });
  }
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
