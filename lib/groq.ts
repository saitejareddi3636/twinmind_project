import Groq from 'groq-sdk';

export const GPT_OSS_120B_MODEL =
  process.env.GROQ_GPT_OSS_MODEL ||
  process.env.GROQ_FAST_MODEL ||
  process.env.GROQ_QUALITY_MODEL ||
  'openai/gpt-oss-120b';
export const FAST_MODEL = GPT_OSS_120B_MODEL;
export const QUALITY_MODEL = GPT_OSS_120B_MODEL;
const TRANSCRIBE_MODEL = process.env.GROQ_TRANSCRIBE_MODEL || 'whisper-large-v3-turbo';

/**
 * Create a fresh Groq client for each request.
 * Why? Each request includes an API key from the client.
 * We don't reuse clients to avoid any accidental key mixing.
 */
export function createGroqClient(apiKey: string): Groq {
  return new Groq({ apiKey });
}

/**
 * Transcribe audio using Whisper Large V3.
 * 
 * Why Whisper V3?
 * - Excellent multilingual support (99+ languages)
 * - Fast inference on Groq's servers
 * - Ranked #1 on OpenAI's accuracy benchmarks
 * - Free/cheap on Groq ($0.30 per hour of audio)
 */
export async function transcribeAudio(audio: Blob, apiKey: string): Promise<string> {
  const client = createGroqClient(apiKey);
  
  const arrayBuffer = await audio.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const response = await client.audio.transcriptions.create({
    file: new File([buffer], 'audio.wav', { type: 'audio/wav' }),
    model: TRANSCRIBE_MODEL,
  });

  return response.text;
}

/**
 * Generate live suggestions.
 * 
 * Model strategy:
 * - Use GPT-OSS 120B by default for assignment consistency
 * - Allow callers to override model (used for retry/re-sample paths)
 */
export async function generateSuggestions(
  transcript: string,
  apiKey: string,
  prompt: string,
  model: string = FAST_MODEL
): Promise<string> {
  const client = createGroqClient(apiKey);

  const response = await client.chat.completions.create({
    // Suggestions are latency-sensitive and work well on a faster model by default.
    model,
    messages: [
      {
        role: 'user',
        content: `${prompt}\n\nTranscript:\n${transcript}`,
      },
    ],
    temperature: 0.7, // Balanced: repeatable but creative
    max_tokens: 1024, // Enough for 3 detailed suggestions
  });

  return response.choices[0]?.message?.content || '';
}

/**
 * Answer a chat question using transcript and chat history.
 * 
 * Why separate from suggestions?
 * - User may ask follow-ups unrelated to auto-generated suggestions
 * - Includes chat history for multi-turn conversation context
 * - Broader transcript context helps for unanticipated questions
 * - Same model with different prompt emphasizes grounding and humility
 *
 * isExpanded flag:
 * - When true: generating an expanded answer for a clicked suggestion
 * - When false: regular chat response
 * - Expanded answers get more tokens and slightly higher temperature for better detail
 *
 * Temperature tuning:
 * - Regular chat (0.7): Confident but not overly creative, avoid robot-like repetition
 * - Expanded answers (0.8): Slightly more creative, allows for richer explanations
 */
export async function chatAnswer(
  message: string,
  transcriptContext: string,
  chatHistory: string,
  apiKey: string,
  prompt: string,
  isExpanded: boolean = false
): Promise<string> {
  const client = createGroqClient(apiKey);

  // For expanded answers (suggestion clicks), use more tokens and context
  const maxTokens = isExpanded ? 2048 : 1024;
  const temperature = isExpanded ? 0.8 : 0.7;
  const model = isExpanded ? QUALITY_MODEL : FAST_MODEL;

  const response = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'user',
        content: `${prompt}\n\nTranscript Context:\n${transcriptContext}\n\nChat History:\n${chatHistory}\n\nUser Question: ${message}`,
      },
    ],
    temperature,
    max_tokens: maxTokens,
  });

  return response.choices[0]?.message?.content || '';
}
