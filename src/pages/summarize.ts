import type { Status } from '../lib/ai';
import { codeCard, pageHeader, wireCodeCards } from '../ui/parts';
import { mountTask, renderTask, type TaskConfig } from '../ui/task';
import type { Page } from './page';
import { ARTICLE, REVIEWS } from './samples';

const CODE = `
const summarizer = await Summarizer.create({
  type: 'key-points',        // tldr | teaser | key-points | headline
  length: 'short',           // short | medium | long
  format: 'markdown',
  preference: 'auto',        // auto | speed | capability
  expectedInputLanguages: ['en'],
  outputLanguage: 'en',
  sharedContext: 'A technical blog post',
});

for await (const chunk of summarizer.summarizeStreaming(text, { context })) {
  output.textContent += chunk;
}`;

const config: TaskConfig<Summarizer> = {
  id: 'sum',
  what: 'summarizer',
  inputLabel: 'Text to summarize',
  placeholder: 'Paste an article, an email thread or meeting notes',
  samples: { Article: ARTICLE, 'English review': 'The new cafe near the station is a real surprise. The staff are welcoming, the croissants are homemade and the wifi is fast. The only downside: it gets very crowded on Saturday mornings, so come early. Prices stay reasonable for the area.', 'French review': REVIEWS.French ?? '' },
  selects: [
    { key: 'type', label: 'Type', values: ['key-points', 'tldr', 'teaser', 'headline'], initial: 'key-points', labels: { 'key-points': 'Key points', tldr: 'TL;DR', teaser: 'Teaser', headline: 'Headline' } },
    { key: 'length', label: 'Length', values: ['short', 'medium', 'long'], initial: 'short' },
    { key: 'format', label: 'Format', values: ['markdown', 'plain-text'], initial: 'markdown' },
    { key: 'preference', label: 'Preference', values: ['auto', 'speed', 'capability'], initial: 'auto' },
  ],
  contextLabel: 'Context for this call',
  contextPlaceholder: 'e.g. The reader is a busy engineering manager',
  runLabel: 'Summarize',
  missing: () => !window.Summarizer,
  availability: opts => window.Summarizer!.availability(opts),
  create: opts => window.Summarizer!.create({ ...opts, sharedContext: 'Text pasted by a conference attendee' }),
  stream: (model, text, opts) => model.summarizeStreaming(text, opts),
};

export const summarizePage: Page = {
  path: 'summarize',
  nav: 'Summarizer',
  icon: 'list',
  group: 'APIs',
  async mount(root) {
    const status: Status = window.Summarizer
      ? await window.Summarizer.availability({ expectedInputLanguages: ['en'], outputLanguage: 'en' }).catch(() => 'unavailable' as const)
      : 'missing';
    root.innerHTML = `
      ${pageHeader({ kicker: 'Summarizer API', title: 'Long text, short answer', lede: 'Four summary types, three lengths and a speed or quality preference. Watch the input quota meter: the model has a budget, and you can measure it before you send.', status, chips: ['Streaming', 'measureInputUsage()'] })}
      ${renderTask(config)}
      ${codeCard(CODE)}`;
    wireCodeCards(root);
    return mountTask(root, config);
  },
};
