import { NextRequest, NextResponse } from 'next/server';
import { generateSuggestions, QUALITY_MODEL } from '@/lib/groq';
import { isValidGroqApiKey, parseSuggestionsResponse, ensureThreeSuggestions, validateSuggestionDiversity } from '@/lib/validation';
import { DEFAULT_LIVE_SUGGESTION_PROMPT } from '@/lib/prompts';
import { buildCacheKey, getFromCache, setInCache } from '@/lib/serverCache';

const SUGGESTIONS_CACHE_TTL_MS = 20_000;

export async function POST(request: NextRequest) {
  const routeStart = performance.now();
  try {
    const parseStart = performance.now();
    const body = await request.json();
    const parseMs = performance.now() - parseStart;
    const { transcript, apiKey, prompt, recentSuggestionTitles } = body;

    if (!transcript || typeof transcript !== 'string') {
      return NextResponse.json(
        { error: 'No transcript provided' },
        { status: 400 }
      );
    }

    if (!apiKey || !isValidGroqApiKey(apiKey)) {
      return NextResponse.json(
        { error: 'Invalid or missing API key' },
        { status: 400 }
      );
    }

    const titleAvoidance = Array.isArray(recentSuggestionTitles)
      ? Array.from(
          new Set(
            recentSuggestionTitles
              .map((title: unknown) => (typeof title === 'string' ? title.trim() : ''))
              .filter(Boolean)
          )
        ).slice(0, 12)
      : [];

    const actualPrompt = `${prompt || DEFAULT_LIVE_SUGGESTION_PROMPT}${
      titleAvoidance.length > 0
        ? `\n\nAvoid repeating or closely paraphrasing these recent suggestion titles:\n- ${titleAvoidance.join('\n- ')}`
        : ''
    }`;

    const cacheKey = buildCacheKey([transcript, actualPrompt, titleAvoidance]);
    const cachedSuggestions = getFromCache<ReturnType<typeof ensureThreeSuggestions>>('suggestions', cacheKey);
    if (cachedSuggestions && cachedSuggestions.length > 0) {
      const totalMs = performance.now() - routeStart;
      return NextResponse.json({
        suggestions: cachedSuggestions,
        meta: {
          cacheHit: true,
          retried: false,
          latencyMs: {
            parse: Math.round(parseMs),
            model: 0,
            postProcess: 0,
            total: Math.round(totalMs),
          },
        },
      });
    }

    // Call Groq model with the transcript and prompt
    // The prompt is engineered to return strict JSON with exactly 3 diverse suggestions
    const modelStart = performance.now();
    let responseText = await generateSuggestions(transcript, apiKey, actualPrompt);
    let modelMs = performance.now() - modelStart;
    
    // Parse and normalize model output. Parser accepts both:
    // - raw JSON arrays
    // - objects containing { suggestions: [...] }
    const postStart = performance.now();
    let suggestions = parseSuggestionsResponse(responseText);
    
    suggestions = ensureThreeSuggestions(suggestions);

    // Validate diversity: check if the batch is meaningfully different
    // If not diverse enough, retry once
    let diversityCheck = validateSuggestionDiversity(suggestions);
    let retried = false;
    
    if (!diversityCheck.isValid) {
      console.warn('Low-diversity suggestions detected:', diversityCheck.reason);
      retried = true;
      
      // Retry once on a second pass to improve structure/diversity adherence.
      try {
        const retryModelStart = performance.now();
        responseText = await generateSuggestions(transcript, apiKey, actualPrompt, QUALITY_MODEL);
        modelMs += performance.now() - retryModelStart;
        suggestions = parseSuggestionsResponse(responseText);
        suggestions = ensureThreeSuggestions(suggestions);
        
        // Check diversity again
        diversityCheck = validateSuggestionDiversity(suggestions);
        if (!diversityCheck.isValid) {
          console.warn('Retry still low diversity:', diversityCheck.reason);
          // Still return empty suggestions rather than showing synthetic fallbacks.
        }
      } catch (retryError) {
        console.error('Retry failed:', retryError);
        // Fall back to first attempt's suggestions
      }
    }

    const postProcessMs = performance.now() - postStart;
    if (diversityCheck.isValid && suggestions.length > 0) {
      setInCache('suggestions', cacheKey, suggestions, SUGGESTIONS_CACHE_TTL_MS);
    }
    const totalMs = performance.now() - routeStart;

    return NextResponse.json({
      suggestions: diversityCheck.isValid ? suggestions : [],
      meta: {
        cacheHit: false,
        retried,
        diversityValid: diversityCheck.isValid,
        diversityReason: diversityCheck.reason || null,
        latencyMs: {
          parse: Math.round(parseMs),
          model: Math.round(modelMs),
          postProcess: Math.round(postProcessMs),
          total: Math.round(totalMs),
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Suggestions error:', error);
    return NextResponse.json(
      { error: `Suggestions generation failed: ${message}` },
      { status: 500 }
    );
  }
}
