import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'audio', 'fighter-voices');
fs.mkdirSync(OUT_DIR, { recursive: true });

function loadGeminiApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const candidates = [
    path.join(ROOT, '.env'),
    path.join(ROOT, '.env.local'),
    path.join(ROOT, '..', 'the-unknown-universe-doodle-beat-em-up', '.env'),
  ];
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    const raw = fs.readFileSync(p, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*GEMINI_API_KEY\s*=\s*(.+?)\s*$/);
      if (m) return m[1].replace(/^["']|["']$/g, '').trim();
    }
  }
  throw new Error('GEMINI_API_KEY not found in environment or .env');
}

const VOICE_LINES = [
  // === ARCADE ANNOUNCER (Fenrir: booming, electric 90s Street Fighter ring announcer!) ===
  { id: 'round_1', voice: 'Fenrir', direction: 'Booming, dramatic 1990s Street Fighter arcade fighting game ring announcer. Crisp, hype, powerful:', text: 'Round One!' },
  { id: 'round_2', voice: 'Fenrir', direction: 'Booming, dramatic 1990s Street Fighter arcade fighting game ring announcer. Crisp, hype, powerful:', text: 'Round Two!' },
  { id: 'final_round', voice: 'Fenrir', direction: 'Intense, thunderous Street Fighter arcade announcer building climax energy:', text: 'Final Round!' },
  { id: 'fight', voice: 'Fenrir', direction: 'Explosive, sudden, electrifying Street Fighter arcade announcer shout starting the match:', text: 'FIGHT!' },
  { id: 'ko', voice: 'Fenrir', direction: 'Shocked, booming classic Street Fighter arcade announcer knockout call:', text: 'K. O.!' },
  { id: 'double_ko', voice: 'Fenrir', direction: 'Shocked, dramatic Street Fighter arcade announcer:', text: 'Double K. O.!' },
  { id: 'perfect', voice: 'Fenrir', direction: 'Awestruck, triumphant Street Fighter arcade announcer:', text: 'PERFECT!' },
  { id: 'time_over', voice: 'Fenrir', direction: 'Dramatic arcade fighting game announcer:', text: 'Time Over!' },
  { id: 'first_attack', voice: 'Fenrir', direction: 'Fast, hype arcade fighting game announcer callout:', text: 'First Attack!' },
  { id: 'counter', voice: 'Fenrir', direction: 'Sharp, punchy arcade fighting game announcer callout:', text: 'Counter!' },
  { id: 'xgod_wins', voice: 'Fenrir', direction: 'Triumphant booming Street Fighter arcade announcer declaring the champion:', text: 'X-God wins!' },
  { id: 'killer_kai_wins', voice: 'Fenrir', direction: 'Triumphant booming Street Fighter arcade announcer declaring the champion:', text: 'Killer Kai wins!' },

  // === X-GOD (Puck: fiery, energetic, aggressive Ken-style teen brawler!) ===
  { id: 'xgod_fireball', voice: 'Puck', direction: 'Fiery, energetic anime teen fighting game hero shouting a Hadouken special attack:', text: 'Ink Blast!' },
  { id: 'xgod_uppercut', voice: 'Puck', direction: 'Explosive, rising anime martial artist shouting a blazing Shoryuken dragon punch:', text: 'Flame Uppercut!' },
  { id: 'xgod_spinkick', voice: 'Puck', direction: 'Fast, fierce anime brawler shouting a spinning hurricane kick attack:', text: 'Blaze Spin Kick!' },
  { id: 'xgod_super', voice: 'Puck', direction: 'Maximum-hype anime hero screaming his ultimate super finisher:', text: 'X-Breaker!' },
  { id: 'xgod_ko', voice: 'Puck', direction: 'Short dramatic fighting game defeat grunt:', text: 'Gahhh!' },

  // === KILLER KAI (Orus: disciplined, focused, heroic Ryu-style cyber martial artist!) ===
  { id: 'kai_fireball', voice: 'Orus', direction: 'Focused, powerful anime martial arts warrior shouting a classic Hadouken energy wave:', text: 'Plasma Hadouken!' },
  { id: 'kai_uppercut', voice: 'Orus', direction: 'Intense, heroic anime martial artist shouting a rising Shoryuken uppercut:', text: 'Thunder Shoryuken!' },
  { id: 'kai_spinkick', voice: 'Orus', direction: 'Disciplined, intense martial arts warrior shouting a spinning kick special move:', text: 'Jet Hurricane!' },
  { id: 'kai_super', voice: 'Orus', direction: 'Thunderous heroic anime warrior unleashing his ultimate super beam:', text: 'Thunderfall!' },
  { id: 'kai_ko', voice: 'Orus', direction: 'Short dramatic fighting game knockout grunt:', text: 'Urghhh!' },
];

function trimAndNormalizePcm16(pcmBuf, sampleRate = 24000) {
  const count = Math.floor(pcmBuf.length / 2);
  const samples = new Int16Array(count);
  for (let i = 0; i < count; i++) {
    samples[i] = pcmBuf.readInt16LE(i * 2);
  }

  // Find peak & trim leading/trailing silence (threshold = 1.8% of peak, min 300)
  let peak = 1;
  for (let i = 0; i < count; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  const thresh = Math.max(300, Math.floor(peak * 0.018));
  let start = 0;
  while (start < count && Math.abs(samples[start]) < thresh) start++;
  let end = count - 1;
  while (end > start && Math.abs(samples[end]) < thresh) end--;

  // Keep tiny 20ms lead & 80ms tail for natural crisp decay
  start = Math.max(0, start - Math.floor(sampleRate * 0.02));
  end = Math.min(count - 1, end + Math.floor(sampleRate * 0.08));

  const outLen = Math.max(1, end - start + 1);
  const gain = Math.min(3.0, 29500 / peak); // Normalize cleanly to ~-1 dBFS
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.012), Math.floor(outLen / 4));

  const outPcm = Buffer.alloc(outLen * 2);
  for (let i = 0; i < outLen; i++) {
    let env = 1.0;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > outLen - fadeSamples) env = (outLen - i) / fadeSamples;
    const val = Math.max(-32767, Math.min(32767, Math.round(samples[start + i] * gain * env)));
    outPcm.writeInt16LE(val, i * 2);
  }
  return outPcm;
}

function encodeWav(pcmBuf, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]);
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generateClip(ai, item, force = false) {
  const outPath = path.join(OUT_DIR, `${item.id}.wav`);
  if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 2000) {
    console.log(`[skip] ${item.id}.wav already exists`);
    return true;
  }

  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-preview-tts',
        contents: [
          {
            role: 'user',
            parts: [{ text: `${item.direction}\nSay ONLY the exact phrase: "${item.text}"` }],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: item.voice,
              },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const audioPart = parts.find((p) => p.inlineData?.data);
      if (!audioPart?.inlineData?.data) {
        throw new Error(`No audio data returned for ${item.id}`);
      }

      const mime = audioPart.inlineData.mimeType || 'audio/L16;rate=24000';
      const rateMatch = mime.match(/rate=(\d+)/);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      const rawPcm = Buffer.from(audioPart.inlineData.data, 'base64');
      const cleanPcm = trimAndNormalizePcm16(rawPcm, sampleRate);
      const wav = encodeWav(cleanPcm, sampleRate);
      fs.writeFileSync(outPath, wav);
      const durSec = (cleanPcm.length / (sampleRate * 2)).toFixed(2);
      console.log(`[ok] ${item.id}.wav (${item.voice}) -> ${durSec}s (${wav.length} bytes)`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[warn] ${item.id} attempt ${attempt}: ${msg}`);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        await wait(6500 * attempt);
      } else {
        await wait(1500 * attempt);
      }
    }
  }
  return false;
}

async function main() {
  const apiKey = loadGeminiApiKey();
  const ai = new GoogleGenAI({ apiKey });
  const force = process.argv.includes('--force');

  let okCount = 0;
  for (const item of VOICE_LINES) {
    const ok = await generateClip(ai, item, force);
    if (ok) okCount++;
    // Gentle pacing to avoid hitting RPM burst limits
    await wait(650);
  }
  console.log(`\nGenerated ${okCount}/${VOICE_LINES.length} fighter voice clips in ${OUT_DIR}`);
  if (okCount < VOICE_LINES.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
