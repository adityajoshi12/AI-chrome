import { languageName } from '../lib/ai';

// Keyed by BCP 47 code. Every source here translates to English in the built-in Translator (Gujarati does not, so it is not offered).
export const REVIEWS: Record<string, string> = {
  hi:
    'यह होटल शहर के बीच में है, इसलिए घूमने के लिए बहुत सुविधाजनक है। कमरे साफ़ और बड़े थे, और नाश्ता स्वादिष्ट था। लेकिन रात में सड़क का शोर काफ़ी था और वाई-फ़ाई बार-बार बंद हो जाता था। कुल मिलाकर पैसे के हिसाब से अच्छा अनुभव रहा।',
  fr:
    "Le nouveau café près de la gare est une vraie surprise. Le personnel est accueillant, les croissants sont faits maison et le wifi est rapide. Seul bémol : il y a beaucoup de monde le samedi matin, donc il vaut mieux venir tôt. Les prix restent raisonnables pour le quartier.",
  es:
    'La aplicación ha mejorado mucho con la última actualización. Ahora carga en menos de dos segundos y el modo sin conexión por fin funciona bien. Sin embargo, las notificaciones siguen llegando tarde y la batería se agota más rápido que antes. Espero que lo solucionen pronto.',
  ja:
    '新しいノートパソコンはとても軽くて、バッテリーも一日中もちます。画面は明るく、キーボードも打ちやすいです。ただし、ポートが少ないので変換アダプターが必要でした。価格は高めですが、仕事用としては満足しています。',
  de:
    'Der Zug hatte heute wieder vierzig Minuten Verspätung, und es gab keine Durchsage. Immerhin war der Wagen sauber und das WLAN hat funktioniert. Wer pünktlich zu einem Termin muss, sollte trotzdem eine frühere Verbindung nehmen.',
};

export const REVIEW_SAMPLES: Record<string, string> = Object.fromEntries(
  Object.entries(REVIEWS).map(([code, text]) => [languageName(code), text]),
);

export const ARTICLE = `Browsers now ship a set of built-in AI APIs that run on the user's own device. Instead of sending text to a cloud endpoint, a web page can ask the browser to summarize, translate, detect languages, or answer free-form prompts with a small built-in model that the browser downloads once and shares across sites.

Because inference happens locally, there are no API keys to protect and no per-request bill. Private text such as emails, notes and support chats never leaves the machine, and features keep working on a plane or in a basement with no signal.

The trade-offs are real. The model is much smaller than frontier cloud models, so it is best at focused tasks: short summaries, classification, extraction and rewriting rather than long reasoning. It also needs a capable device, and the first use triggers a one-time download. Good apps check availability first, show progress during the download, and fall back to a server or hide the feature when the device cannot run it.`;

export const DRAFT = 'hey team, the deploy is delayed again because qa found 3 blockers. we will probably ship thursday but no promises. pls dont tell the customer yet.';

export const TYPOS = 'Their going to the conferance tomorow, and they has prepared there slides already. Its going to be a grate talk about on-device AI.';

export const INVOICE = `Invoice INV-2026-0412 from Sharma Electronics, CG Road, Ahmedabad.
Billed to: DevFest Ahmedabad organising team. Date: 14 November 2026.
2 x wireless presenter at Rs 1,850 each, 1 x HDMI adapter at Rs 900.
Subtotal Rs 4,600, GST 18% Rs 828, total due Rs 5,428 by 30 November 2026.`;
