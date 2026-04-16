import { getDetailedContext, getTranscriptContext } from './prompts';

const chunks = [
  { text: 'Kickoff and requirements.', timestamp: '10:00:00 AM' },
  { text: 'Latency concerns raised.', timestamp: '10:00:30 AM' },
  { text: 'Need p95 under 500ms.', timestamp: '10:01:00 AM' },
  { text: 'Action items assigned.', timestamp: '10:01:30 AM' },
];

describe('getTranscriptContext', () => {
  it('returns only the configured recent chunk window', () => {
    const context = getTranscriptContext(chunks, 2);

    expect(context).toContain('10:01:00 AM');
    expect(context).toContain('10:01:30 AM');
    expect(context).not.toContain('10:00:00 AM');
    expect(context).toContain('[LATEST]');
  });

  it('returns no-transcript marker for empty chunks', () => {
    expect(getTranscriptContext([], 5)).toBe('[No transcript yet]');
  });
});

describe('getDetailedContext', () => {
  it('includes a context header when older chunks are omitted', () => {
    const context = getDetailedContext(chunks, 2);

    expect(context).toContain('[Context: 2 earlier exchanges');
    expect(context).toContain('[10:01:00 AM] Need p95 under 500ms.');
    expect(context).toContain('[10:01:30 AM] Action items assigned.');
  });

  it('returns no-transcript marker for empty chunks', () => {
    expect(getDetailedContext([], 10)).toBe('[No transcript yet]');
  });
});