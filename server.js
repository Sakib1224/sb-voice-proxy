require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = Number(process.env.PORT || 8787);
const ELEVENLABS_API_KEY = (process.env.ELEVENLABS_API_KEY || "").trim();
const DEFAULT_MODEL_ID = (process.env.DEFAULT_MODEL_ID || "eleven_multilingual_v2").trim();

app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"]
  })
);
app.use(express.json({ limit: "256kb" }));

app.get("/", (req, res) => {
  res.json({
    service: "SB VOICE AI 5.5 Pro Max Proxy",
    status: "running",
    keyConfigured: Boolean(ELEVENLABS_API_KEY)
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    elevenlabsKeyConfigured: Boolean(ELEVENLABS_API_KEY),
    defaultModelId: DEFAULT_MODEL_ID
  });
});

app.get("/api/voices", async (req, res) => {
  if (!ELEVENLABS_API_KEY) {
    return res.status(503).json({ error: "ELEVENLABS_API_KEY is missing on server." });
  }
  try {
    const r = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        Accept: "application/json"
      }
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return res.status(r.status).json({ error: data.detail?.message || "Failed to fetch voices" });
    }
    const voices = (data.voices || []).map((v) => ({
      voice_id: v.voice_id,
      name: v.name,
      category: v.category || "premade"
    }));
    res.json({ ok: true, voices });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/tts", async (req, res) => {
  if (!ELEVENLABS_API_KEY) {
    return res.status(503).json({ error: "ELEVENLABS_API_KEY is missing on server." });
  }
  try {
    const {
      text,
      voiceId = "JBFqnCBsd6RMkjVDRZzb",
      modelId = DEFAULT_MODEL_ID,
      outputFormat = "mp3_44100_128",
      stability = 0.5,
      similarityBoost = 0.8,
      style = 0.15,
      useSpeakerBoost = true
    } = req.body || {};

    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: "Text is required." });
    }

    const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      String(voiceId).trim()
    )}?output_format=${encodeURIComponent(String(outputFormat).trim())}`;

    const up = await fetch(endpoint, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
        Accept: "audio/mpeg"
      },
      body: JSON.stringify({
        text: String(text).trim(),
        model_id: String(modelId).trim(),
        voice_settings: {
          stability: Number(stability),
          similarity_boost: Number(similarityBoost),
          style: Number(style),
          use_speaker_boost: Boolean(useSpeakerBoost)
        }
      })
    });

    if (!up.ok) {
      const errJson = await up.json().catch(() => ({}));
      return res.status(up.status).json({ error: errJson.detail?.message || "ElevenLabs TTS failed" });
    }

    const buf = Buffer.from(await up.arrayBuffer());
    res.setHeader("Content-Type", up.headers.get("content-type") || "audio/mpeg");
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/voice-clone/verify-consent", (req, res) => {
  const { speakerName, consentConfirmed, authorizedOwner } = req.body || {};
  if (!speakerName || consentConfirmed !== true || authorizedOwner !== true) {
    return res.status(403).json({ approved: false, error: "Consent & owner authorization required." });
  }
  res.json({ approved: true, ticket: "SB-" + Date.now().toString(36).toUpperCase() });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`SB VOICE AI Proxy running on port ${PORT}`);
});
