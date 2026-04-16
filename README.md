# TwinMind: Real-Time Meeting Copilot

TwinMind is a live meeting assistant that listens to audio, transcribes conversation in near real-time, and surfaces actionable suggestions you can expand into grounded answers.

I built this as a practical take-home: fast enough to feel live, structured enough to be reliable, and clear enough to demo confidently.

## What the app does

- Captures microphone audio in chunks
- Transcribes each chunk via Groq Whisper
- Uses GPT-OSS 120B for suggestions and chat answers
- Generates suggestion batches in three lanes:
  - Question
  - Insight
  - Action
- Expands clicked suggestions into deeper, transcript-grounded answers
- Supports manual chat against the same meeting context
- Lets you tune prompts and context windows
- Exports transcript, suggestions, and chat history as JSON

## Why I designed it this way

The main product tension is speed vs depth.

- During a live conversation, suggestions must show up quickly or they are not useful.
- When a user clicks a suggestion, they expect a deeper answer with more structure.

So I split behavior into two paths:

- Live suggestion path: optimized for low latency and high signal
- Expanded answer path: optimized for depth and quality

This separation made the UX feel responsive without sacrificing the quality of deeper follow-ups.

## My approach

I focused on three principles:

1. Keep the live loop fast.
2. Keep model output constrained and parseable.
3. Keep the UI transparent about loading/error/empty states.

From there, most implementation decisions were small guardrails around those principles: context windows, schema enforcement, retries, dedupe, and clear user feedback.

## Architecture overview

This is a Next.js App Router project with a single frontend and API routes in the same repo.

- Frontend
  - React + TypeScript components
  - Session state stored in context
  - Dark, panel-based three-column workspace
- API routes
  - app/api/transcribe/route.ts
  - app/api/suggestions/route.ts
  - app/api/chat/route.ts
- Shared libs
  - lib/groq.ts for model calls
  - lib/prompts.ts for prompt templates/context helpers
  - lib/validation.ts for parsing + diversity checks
  - lib/serverCache.ts for short-lived in-memory caching

Core flow:

mic -> transcript -> suggestions -> click suggestion -> expanded answer

Manual chat runs in parallel and uses the same grounded context strategy.

## Prompt strategy

I use different prompts for different jobs instead of one giant universal prompt.

- Live suggestion prompt
  - Requires strict JSON output
  - Requires exactly three suggestions
  - Forces one of each type: question, insight, action
  - Rejects repeated/near-duplicate ideas
- Detailed answer prompt
  - Used when clicking a suggestion
  - Prioritizes structured, practical expansion
  - Keeps responses concise but deeper than live suggestions
- Chat prompt
  - More conversational than expansion mode
  - Still grounded in transcript + chat history

This keeps outputs intentional and predictable by interaction mode.

## Context window strategy

Different tasks get different context sizes.

- Live suggestions: smaller recent window (default 5 chunks)
  - Lower token cost
  - Lower latency
  - Higher relevance to what was just said
- Detailed answers/chat: broader window (default 10 chunks)
  - Better grounding for multi-step answers
  - Better continuity for manual Q&A

This is the core latency vs depth tradeoff:

- small context for speed in the live loop
- larger context for quality when the user asks for depth

## Key product decisions

- Enforce suggestion diversity by type and similarity checks
- Parse model output defensively and validate shape before rendering
- Retry suggestion generation once on a second pass when needed
- Preserve source context for each suggestion batch so expansion is grounded to what generated it
- Keep state bounded (transcript/messages/suggestions caps) to avoid UI slowdowns
- Expose loading states where users are likely to hesitate

## Grounding and hallucination control

- All chat/expansion requests include explicit transcript context
- Prompts instruct the model to acknowledge insufficient context rather than guess
- Suggestion and answer generation are scoped to meeting content
- Invalid suggestion payloads are dropped rather than silently rendered

## Challenges I ran into

- Balancing latency and suggestion quality in a real-time loop
- Keeping suggestion batches diverse instead of repetitive
- Making clicked answers deeper without becoming verbose
- Keeping the UI polished without overbuilding the project
- Handling unreliable model JSON safely and consistently

## Tradeoffs made

- API key is client-provided for demo speed, not production security
- In-memory cache improves responsiveness but is process-local
- Validation is strict enough to keep quality high, which can occasionally return empty suggestion batches when output is malformed
- Prompt customization is powerful but can degrade output if heavily edited by users

## What I’d improve next

- Add streaming transcript and streaming assistant responses
- Add structured-output mode with formal JSON schema from the model provider when available
- Add server-side key handling and authenticated sessions
- Add lightweight automated tests for parser/validator and route contracts
- Add conversation timeline playback and richer export formats

## Setup instructions

Prerequisites:

- Node.js 18+
- npm
- Groq API key

Install:

```bash
npm install
```

## How to run locally

```bash
npm run dev
```

Open:

- http://localhost:3000

Then open Settings in the app and paste your Groq API key.

## How the Groq API key is handled

In this take-home build, the key is stored in localStorage and sent with API requests from the client.

This is acceptable for a demo submission and easy reviewer setup, but it is not production-safe.

For production, I would move key management server-side behind authenticated user sessions and secret storage.

## Notes for reviewers

- The project is intentionally scoped for a take-home: clean, modular, and demoable.
- I prioritized reliability and user clarity over flashy complexity.
- Main flows to verify:
  - microphone recording and transcription
  - automatic suggestions during recording as each transcribed chunk arrives
  - suggestion click -> expanded answer in chat
  - manual chat grounded in transcript
  - settings edits and prompt validation
  - export JSON

If you test with short recordings, suggestions should still appear once transcription finishes, and the UI should clearly indicate when generation is in progress.
