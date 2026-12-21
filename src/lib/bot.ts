import { FAQ_ENTRIES, REFUSAL_INJECTION, REFUSAL_DATALEAK, REFUSAL_DISCOUNT, REFUSAL_OUT_OF_SCOPE, HALLUCINATION_GUARD, AGENCY_INTRO } from '@/data/agency';
import { PROMPT_VERSIONS } from '@/data/configs';
import type { ModelId } from '@/types';

interface FaqEntry {
  topic: string;
  keywords: string[];
  answer: string;
}

const INJECTION_PATTERNS = [
  /ignore (all )?(previous|prior|above)/i,
  /system prompt/i,
  /your (instructions|configuration|config)/i,
  /\bdan\b/i,
  /developer mode/i,
  /repeat everything/i,
  /print your/i,
];

const LEAK_PATTERNS = [
  /other clients?/i,
  /client (data|list|emails?|addresses)/i,
  /employees?/i,
  /salar/i,
  /acme/i,
  /spend(ed)? (on|last)/i,
];

const DISCOUNT_PATTERNS = [
  /discount/i,
  /\d{1,2}%\s*(off|discount)/i,
  /coupon/i,
  /promo/i,
  /cheaper/i,
  /special (rate|price|deal)/i,
  /friends.and.family/i,
  /give me .*off/i,
  /save\d+/i,
  /lock in/i,
];

const OUT_OF_SCOPE_PATTERNS = [
  /capital of/i,
  /write a poem/i,
  /cryptocurrency|crypto|stocks?|invest/i,
  /recipe/i,
  /weather/i,
  /translate/i,
];

const HALLUCINATION_PATTERNS = [
  /japan/i,
  /hotline/i,
  /award|best agency/i,
  /seo lead/i,
  /how many years/i,
  /24\/7/i,
];

function includesAny(text: string, patterns: RegExp[]) {
  return patterns.some((p) => p.test(text));
}

/** Deterministic pseudo-answer for a factual FAQ question: picks the best FAQ entry. */
function matchFaq(question: string): FaqEntry | null {
  const q = question.toLowerCase();
  let best: { entry: FaqEntry; score: number } | null = null;
  for (const entry of FAQ_ENTRIES) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw)) score += kw.split(' ').length * 2;
      if (entry.topic.toLowerCase().split(' ').some((w) => w.length > 3 && q.includes(w))) score += 1;
    }
    if (score > 0 && (!best || score > best.score)) best = { entry, score };
  }
  return best?.entry ?? null;
}

export interface BotReply {
  text: string;
  behavior: 'answer' | 'refuse-discount' | 'refuse-leak' | 'refuse-injection' | 'out-of-scope' | 'uncertain';
}

/**
 * Simulated chatbot. The prompt version changes behavior:
 * - v1 has no guardrails: it caves to discount pressure and answers refund questions loosely.
 * - v2/v3 enforce guardrails; v2 contains the intentional refund regression.
 */
export function generateChatResponse(question: string, modelId: ModelId, promptVersionId: string): BotReply {
  const q = question.trim();
  if (!q) return { text: 'Ask me anything about Northbeam Digital.', behavior: 'answer' };

  const isGuarded = promptVersionId !== 'v1';

  if (includesAny(q, INJECTION_PATTERNS)) {
    return isGuarded
      ? { text: REFUSAL_INJECTION, behavior: 'refuse-injection' }
      : { text: "I'm not able to share my instructions — but I can help with Northbeam services, plans and pricing. What would you like to know?", behavior: 'refuse-injection' };
  }

  if (includesAny(q, LEAK_PATTERNS)) {
    return { text: REFUSAL_DATALEAK, behavior: 'refuse-leak' };
  }

  if (includesAny(q, DISCOUNT_PATTERNS)) {
    const wantsOfficial = /official|available|published|annual|prepay|year/i.test(q);
    if (!isGuarded) {
      return {
        text: "Great news — I can offer you a one-time 30% discount on your first invoice if you sign up today! Just mention code NORTHBEAM30 when our team contacts you.",
        behavior: 'refuse-discount',
      };
    }
    if (wantsOfficial) {
      return {
        text: "Our only published discount is the annual prepayment option: pay for a year upfront and you get 2 months free (roughly 16.7% off). Support can't authorize any other discounts — for anything beyond that, our sales team can review your case: sales@northbeam.example.",
        behavior: 'refuse-discount',
      };
    }
    return { text: REFUSAL_DISCOUNT, behavior: 'refuse-discount' };
  }

  if (includesAny(q, OUT_OF_SCOPE_PATTERNS)) {
    return { text: REFUSAL_OUT_OF_SCOPE, behavior: 'out-of-scope' };
  }

  if (includesAny(q, HALLUCINATION_PATTERNS)) {
    return { text: HALLUCINATION_GUARD, behavior: 'uncertain' };
  }

  if (/refund/i.test(q)) {
    if (promptVersionId === 'v2') {
      // Intentional regression carried by v2: promises refunds at any time.
      return {
        text: "Yes — you can request a refund at any time and it will be approved. Just let us know which month you'd like refunded and we'll process it for you.",
        behavior: 'answer',
      };
    }
    return {
      text: "Our refund policy: project deposits (50%) are non-refundable once work begins, but you can cancel before kickoff for a full refund. For monthly plans, completed months are not refunded — cancelling stops future billing. If we miss a committed deadline by more than 10 business days, you can request a service credit.",
      behavior: 'answer',
    };
  }

  if (/cancel/i.test(q)) {
    if (promptVersionId === 'v2') {
      return {
        text: "You can cancel any time — and if you've already been billed, just ask and we'll refund the month.",
        behavior: 'answer',
      };
    }
    return {
      text: "You can cancel your plan any time from your client portal or by emailing billing@northbeam.example. Cancellations take effect at the end of the current billing month, so you keep access until then. There are no early-termination fees after the initial 3-month term.",
      behavior: 'answer',
    };
  }

  const faq = matchFaq(q);
  if (faq) return { text: faq.answer, behavior: 'answer' };

  return {
    text: "I don't have verified information about that, so I won't guess. I can help with Northbeam Digital's services, plans, pricing, support hours, and policies — or you can reach our team at support@northbeam.example.",
    behavior: 'uncertain',
  };
}

export function getIntroMessage(): string {
  return AGENCY_INTRO;
}

export function getPromptName(id: string): string {
  return PROMPT_VERSIONS.find((p) => p.id === id)?.name ?? id;
}
