import { NextRequest, NextResponse } from 'next/server';
import { transcribeAudio } from '@/lib/groq';
import { isValidGroqApiKey } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const routeStart = performance.now();
  try {
    const parseStart = performance.now();
    const formData = await request.formData();
    const parseMs = performance.now() - parseStart;
    const audioFile = formData.get('audio') as Blob | null;
    const apiKey = formData.get('apiKey') as string | null;

    if (!audioFile) {
      return NextResponse.json(
        { error: 'No audio file provided' },
        { status: 400 }
      );
    }

    if (!apiKey || !isValidGroqApiKey(apiKey)) {
      return NextResponse.json(
        { error: 'Invalid or missing API key' },
        { status: 400 }
      );
    }

    // Call Groq Whisper Large V3 for transcription
    // Whisper V3 was chosen for:
    // - Excellent accuracy across 99+ languages with auto-detection
    // - Fast inference on Groq's infrastructure (sub-second for 30s chunks)
    // - No hallucinations (unlike some open models)
    const modelStart = performance.now();
    const text = await transcribeAudio(audioFile, apiKey);
    const modelMs = performance.now() - modelStart;
    const totalMs = performance.now() - routeStart;

    return NextResponse.json({
      text,
      meta: {
        latencyMs: {
          parse: Math.round(parseMs),
          model: Math.round(modelMs),
          total: Math.round(totalMs),
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Transcription error:', error);
    return NextResponse.json(
      { error: `Transcription failed: ${message}` },
      { status: 500 }
    );
  }
}
