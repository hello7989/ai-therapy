// Speech-to-Speech backend using ElevenLabs and Groq APIs
// Place this file in the server/ directory
import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { getUserHistory, addUserInteraction } from './memory.js';

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

// API keys (use environment variables)
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

// Whisper transcription endpoint (local)
const WHISPER_URL = 'http://localhost:5001/transcribe';

// POST /api/speech-to-speech
router.post('/', upload.single('audio'), async (req, res) => {
  const userId = req.body.userId || 'anonymous';
  const audioPath = req.file.path;
  try {
    console.log('Received audio for user:', userId, 'at', audioPath);
    // 1. Transcribe audio using Whisper
    const formData = new FormData();
    formData.append('audio', fs.createReadStream(audioPath));
    console.log('Sending audio to Whisper server...');
    const whisperResp = await axios.post('http://localhost:5001/transcribe', formData, {
      headers: formData.getHeaders(),
      timeout: 30000
    });
    console.log('Whisper response:', whisperResp.data);
    const transcript = whisperResp.data.text;
    if (!transcript || transcript.trim() === '') {
      throw new Error('Whisper returned empty transcript');
    }
    // 2. Get AI reply from Groq
    console.log('Sending transcript to Groq:', transcript);
    const groqResp = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama3-8b-8192',
        messages: [
          { role: 'user', content: transcript },
        ],
      },
      {
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000
      }
    );
    const aiReply = groqResp.data.choices[0].message.content;
    if (!aiReply || aiReply.trim() === '') {
      throw new Error('Groq returned empty reply');
    }
    // 3. Synthesize reply with ElevenLabs
    console.log('Sending AI reply to ElevenLabs:', aiReply);
    const elevenResp = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
      {
        text: aiReply,
        model_id: 'eleven_multilingual_v2',
      },
      {
        headers: {
          'xi-api-key': ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
        },
        responseType: 'arraybuffer',
        timeout: 30000
      }
    );
    const audioBuffer = Buffer.from(elevenResp.data);
    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('ElevenLabs returned empty audio');
    }
    // 4. Save transcript and reply in session
    addUserInteraction(userId, transcript, aiReply);
    // 5. Return audio and transcript
    res.set('Content-Type', 'audio/mpeg');
    res.set('Transcript', transcript);
    res.set('AI-Reply', aiReply);
    res.send(audioBuffer);
  } catch (err) {
    console.error('Speech-to-speech error:', err);
    res.status(500).json({ error: 'Speech-to-speech failed', details: err.message });
  } finally {
    fs.unlink(audioPath, () => {}); // Clean up upload
  }
});

export default router;
