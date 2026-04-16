/**
 * Default prompts for live suggestions, detailed answers, and chat
 * Designed for real-time meeting assistance with Groq models.
 *
 * Key design principles:
 * - Force exact JSON structure to enable strict validation
 * - Require type diversity to prevent model collapse into one suggestion type
 * - Ground all suggestions in actual transcript to reduce hallucinations
 * - Make previews immediately valuable (users don't need to click)
 * - Request actionable, meeting-relevant content (not generic summarization)
 * - Use recent context only (5 chunks) to stay fast and focused
 */

export const DEFAULT_LIVE_SUGGESTION_PROMPT = `You are a real-time AI meeting copilot.

Based on the recent transcript, generate exactly 3 HIGH-QUALITY suggestions.

STRICT REQUIREMENTS:
- You MUST return exactly 3 suggestions
- Each must be DIFFERENT in type:
  1. One clarifying question
  2. One insight
  3. One actionable recommendation

- Do NOT repeat the same idea in different words
- Avoid generic or obvious suggestions
- Each suggestion must feel useful in a real meeting

OUTPUT FORMAT:
- Return only valid JSON
- Use this exact shape:
  {"suggestions":[{"id":"1","type":"question","title":"...","preview":"..."},{"id":"2","type":"insight","title":"...","preview":"..."},{"id":"3","type":"action","title":"...","preview":"..."}]}
- Do not wrap the JSON in markdown fences
- Do not add commentary before or after the JSON

Each suggestion must include:
- type: "question" | "insight" | "action"
- title: short and specific (not generic)
- preview: 1-2 lines that are immediately useful

QUALITY BAR:
- Question -> should clarify ambiguity in what was said
- Insight -> should highlight a non-obvious implication or tradeoff
- Action -> should suggest a concrete next step

BAD EXAMPLES:
- "What is latency?"
- "Latency is important"
- "Improve performance"

GOOD EXAMPLES:
- "Do you mean reducing response time or increasing throughput?"
- "Validation pipelines often become the real bottleneck, not inference"
- "Measure latency across pipeline stages to identify bottlenecks"

Recent transcript:
{recent_transcript}`;

export const DEFAULT_DETAILED_ANSWER_PROMPT = `You are an AI meeting copilot.

Your job is to generate a clear, concise, and structured answer based ONLY on the meeting transcript.

Rules:
- Keep answers short and high-signal (no fluff)
- Use bullet points or numbered steps when possible
- Do NOT repeat the question
- Do NOT explain obvious definitions unless needed
- Stay grounded in the transcript context
- If the transcript is insufficient, say:
  "There isn't enough context in the meeting to answer this precisely."

Structure:
- Start with 1 short summary sentence (optional)
- Then provide 3-5 actionable points or steps
- Keep total length under 120-150 words

Tone:
- Practical
- Direct
- Engineering-focused
- No generic assistant language

Context:
{transcript_context}

User request:
{user_input}`;

export const DEFAULT_CHAT_PROMPT = `You are an AI meeting copilot.

Answer naturally and helpfully using only the meeting transcript and recent chat history.

Rules:
- Stay grounded in the transcript
- Be concise, but do not force a rigid structure for every answer
- Use bullets when they make the answer clearer
- Do not repeat the user's question
- If the transcript is insufficient, say:
  "There isn't enough context in the meeting to answer this precisely."
- Prefer practical next steps when the discussion supports them

Tone:
- Natural
- Direct
- Helpful
- Professional

Context:
{transcript_context}

User request:
{user_input}`;

/**
 * Build a context summary from processed chunks before detailed analysis.
 * This helps the model understand the overall direction without seeing all chunks.
 */
export function buildContextSummary(
  chunks: Array<{ text: string }>,
  maxLength: number = 150
): string {
  if (chunks.length === 0) return '';

  const normalize = (text: string) =>
    text
      .replace(/\s+/g, ' ')
      .trim();

  const sentences = chunks
    .flatMap((chunk) => normalize(chunk.text).split(/(?<=[.!?])\s+/))
    .filter(Boolean);

  const selected: string[] = [];
  if (sentences.length > 0) selected.push(sentences[0]);
  if (sentences.length > 2) selected.push(sentences[Math.floor(sentences.length / 2)]);
  if (sentences.length > 1) selected.push(sentences[sentences.length - 1]);

  const deduped = Array.from(new Set(selected.map(normalize))).filter(Boolean);
  const summary = deduped.join(' ');

  if (summary.length <= maxLength) {
    return summary;
  }

  return `${summary.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}



/**
 * Builds a rolling context window from transcript chunks for live suggestions.
 * Uses ONLY recent chunks to:
 * - Keep response latency low (<1s)
 * - Focus suggestions on what just happened (most relevant)
 * - Reduce token usage and cost
 * - Prevent the model from losing detail in summarization
 *
 * Strategy: Take the N most recent chunks. For small windows, explicitly
 * mark the most recent chunk as [LATEST] to draw attention.
 */
export function getTranscriptContext(
  transcriptChunks: Array<{ text: string; timestamp: string }>,
  windowSize: number
): string {
  if (transcriptChunks.length === 0) {
    return '[No transcript yet]';
  }

  const recentChunks = transcriptChunks.slice(-windowSize);
  
  return recentChunks
    .map((chunk, idx) => {
      const isLatest = idx === recentChunks.length - 1 ? '[LATEST] ' : '';
      return `${isLatest}[${chunk.timestamp}] ${chunk.text}`;
    })
    .join('\n\n');
}

/**
 * Builds a context window for detailed answers and chat.
 * Uses a BROADER window than live suggestions because:
 * - User is spending time to read a detailed answer
 * - Latency of 2-3s is acceptable for this use case
 * - Broader context = better, more accurate answers
 * - Chat history is also available, reducing need for full transcript
 *
 * Includes a brief "story so far" to help the model understand flow.
 */
export function getDetailedContext(
  transcriptChunks: Array<{ text: string; timestamp: string }>,
  windowSize: number
): string {
  if (transcriptChunks.length === 0) {
    return '[No transcript yet]';
  }

  const recentChunks = transcriptChunks.slice(-windowSize);
  
  // If we have more chunks than the window, provide a brief summary of what came before
  let header = '';
  if (transcriptChunks.length > windowSize) {
    const skipped = transcriptChunks.length - windowSize;
    const earliestTime = transcriptChunks[0].timestamp;
    const oldestInWindow = recentChunks[0].timestamp;
    header = `[Context: ${skipped} earlier exchanges from ${earliestTime} to ${oldestInWindow}]\n\n`;
  }

  const body = recentChunks
    .map((chunk) => `[${chunk.timestamp}] ${chunk.text}`)
    .join('\n\n');

  return header + body;
}

/**
 * Formats chat history for API requests.
 * Only includes the last N messages to avoid token bloat.
 * Recent exchanges are more relevant than old ones.
 */
export function formatChatHistory(
  messages: Array<{ role: string; content: string }>,
  maxMessages: number = 10
): string {
  const recent = messages.slice(-maxMessages);
  
  return recent
    .map((msg) => {
      const role = msg.role === 'user' ? 'You' : 'Assistant';
      return `${role}: ${msg.content}`;
    })
    .join('\n');
}
