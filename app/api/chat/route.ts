import { NextRequest, NextResponse } from 'next/server';
import { chatAnswer } from '@/lib/groq';
import { isValidGroqApiKey } from '@/lib/validation';
import { DEFAULT_CHAT_PROMPT, DEFAULT_DETAILED_ANSWER_PROMPT, formatChatHistory } from '@/lib/prompts';
import { buildCacheKey, getFromCache, setInCache } from '@/lib/serverCache';

const CHAT_CACHE_TTL_MS = 45_000;

export async function POST(request: NextRequest) {
  const routeStart = performance.now();
  try {
    const parseStart = performance.now();
    const body = await request.json();
    const parseMs = performance.now() - parseStart;
    const { message, transcriptContext, chatHistory, apiKey, prompt, isSuggestionExpansion } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'No message provided' },
        { status: 400 }
      );
    }

    if (!transcriptContext || typeof transcriptContext !== 'string') {
      return NextResponse.json(
        { error: 'No transcript context provided' },
        { status: 400 }
      );
    }

    if (!apiKey || !isValidGroqApiKey(apiKey)) {
      return NextResponse.json(
        { error: 'Invalid or missing API key' },
        { status: 400 }
      );
    }

    // When a suggestion is clicked, the user intends to see a detailed expanded answer
    // not just a regular chat response. Use the detailed answer prompt instead.
    const isExpanded = isSuggestionExpansion === true;
    const actualPrompt = isExpanded 
      ? (prompt || DEFAULT_DETAILED_ANSWER_PROMPT)
      : (prompt || DEFAULT_CHAT_PROMPT);
    
    // Format chat history: takes recent messages only to avoid token bloat
    // This keeps conversation context clear while limiting API costs
    const formattedChatHistory = Array.isArray(chatHistory)
      ? formatChatHistory(chatHistory)
      : '';

    const cacheKey = buildCacheKey([
      message,
      transcriptContext,
      formattedChatHistory,
      actualPrompt,
      isExpanded,
    ]);

    const cachedResponse = getFromCache<string>('chat', cacheKey);
    if (cachedResponse) {
      const totalMs = performance.now() - routeStart;
      return NextResponse.json({
        response: cachedResponse,
        meta: {
          cacheHit: true,
          latencyMs: {
            parse: Math.round(parseMs),
            model: 0,
            total: Math.round(totalMs),
          },
        },
      });
    }

    // Generate response based on whether this is a suggestion expansion or regular chat
    const modelStart = performance.now();
    const response = await chatAnswer(
      message,
      transcriptContext,
      formattedChatHistory,
      apiKey,
      actualPrompt,
      isExpanded // Pass flag to potentially adjust model parameters for expanded answers
    );
    const modelMs = performance.now() - modelStart;

    setInCache('chat', cacheKey, response, CHAT_CACHE_TTL_MS);

    const totalMs = performance.now() - routeStart;

    return NextResponse.json({
      response,
      meta: {
        cacheHit: false,
        latencyMs: {
          parse: Math.round(parseMs),
          model: Math.round(modelMs),
          total: Math.round(totalMs),
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: `Chat failed: ${message}` },
      { status: 500 }
    );
  }
}
