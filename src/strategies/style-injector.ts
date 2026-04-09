import type { StyleArchetype } from '../types.js';

/**
 * Local text transformations applied before LLM rewriting
 * to break the most obvious AI patterns.
 */

const AI_WORDS_MAP: Record<string, string[]> = {
  'profound': ['deep', 'major', 'significant', 'serious'],
  'conundrum': ['problem', 'issue', 'challenge', 'puzzle'],
  'quandary': ['dilemma', 'problem', 'difficulty', 'issue'],
  'persistently': ['constantly', 'continually', 'always', 'regularly'],
  'stakeholders': ['people involved', 'groups', 'parties', 'everyone involved'],
  'spectrum': ['board', 'field', 'area', 'range'],
  'prodigious': ['huge', 'massive', 'large', 'immense'],
  'juxtaposed': ['placed next to', 'compared', 'put next to', 'set alongside'],
  'suboptimal': ['poor', 'bad', 'less than ideal', 'not great'],
  'unparalleled': ['unmatched', 'huge', 'unique', 'massive'],
  'deficiencies': ['flaws', 'problems', 'weaknesses', 'gaps'],
  'inefficacies': ['failures', 'inefficiencies', 'problems', 'weak points'],
  'prevailing': ['current', 'existing', 'common', 'widespread'],
  'incongruity': ['mismatch', 'difference', 'inconsistency', 'clash'],
  'attributable': ['due to', 'caused by', 'because of', 'traced to'],
  'exacerbating': ['worsening', 'making worse', 'aggravating', 'compounding'],
  'cognizance': ['awareness', 'understanding', 'knowledge', 'recognition'],
  'elucidate': ['explain', 'clarify', 'clear up', 'show'],
  'adjuncts': ['additions', 'extras', 'add-ons', 'accessories'],
  'perennial': ['constant', 'ongoing', 'continual', 'endless'],
  'delve': ['explore', 'dig into', 'look at', 'examine'],
  'delving': ['exploring', 'digging into', 'looking at', 'examining'],
  'tapestry': ['mix', 'blend', 'collection', 'web'],
  'multifaceted': ['complex', 'varied', 'many-sided', 'layered'],
  'paradigm': ['model', 'approach', 'framework', 'way of thinking'],
  'holistic': ['complete', 'whole', 'full', 'all-around'],
  'synergy': ['collaboration', 'combined effort', 'teamwork', 'working together'],
  'leverage': ['use', 'take advantage of', 'build on', 'make use of'],
  'robust': ['strong', 'solid', 'reliable', 'tough'],
  'utilize': ['use', 'work with', 'employ', 'apply'],
  'facilitate': ['help', 'make easier', 'support', 'enable'],
  'optimize': ['improve', 'fine-tune', 'make better', 'sharpen'],
  'comprehensive': ['thorough', 'complete', 'detailed', 'full'],
  'subsequently': ['then', 'after that', 'later', 'next'],
  'moreover': ['also', 'plus', 'on top of that', 'and'],
  'furthermore': ['also', 'what\'s more', 'and', 'besides'],
  'additionally': ['also', 'and', 'on top of that', 'plus'],
  'consequently': ['so', 'as a result', 'because of this', 'that meant'],
  'nevertheless': ['still', 'even so', 'but', 'yet'],
  'pivotal': ['key', 'critical', 'important', 'central'],
  'nuanced': ['subtle', 'detailed', 'fine-grained', 'complex'],
  'underscore': ['highlight', 'show', 'emphasize', 'point to'],
  'underscores': ['highlights', 'shows', 'emphasizes', 'points to'],
  'imperative': ['essential', 'critical', 'necessary', 'vital'],
  'groundbreaking': ['new', 'innovative', 'fresh', 'original'],
  'cutting-edge': ['modern', 'latest', 'new', 'advanced'],
  'transformative': ['game-changing', 'powerful', 'significant', 'major'],
  'empower': ['enable', 'help', 'give power to', 'support'],
};

const AI_PHRASES_MAP: Record<string, string[]> = {
  'it is important to note': ['worth mentioning', 'keep in mind', 'one thing to note'],
  'it should be noted': ['it\'s worth pointing out', 'keep in mind', 'note that'],
  'it is worth noting': ['interestingly', 'notably', 'one thing I noticed'],
  'plays a crucial role': ['matters a lot', 'is key', 'really matters'],
  'plays a vital role': ['is essential', 'matters greatly', 'is really important'],
  'in today\'s world': ['these days', 'right now', 'nowadays'],
  'in today\'s society': ['in modern life', 'these days', 'in our world'],
  'in conclusion': ['to wrap up', 'so', 'all in all'],
  'in summary': ['to sum up', 'basically', 'the bottom line is'],
  'in the realm of': ['in', 'when it comes to', 'in the area of'],
  'navigating the': ['dealing with', 'working through', 'figuring out'],
  'in an era of': ['with so much', 'in a time of', 'given all the'],
  'the importance of': ['why...matters', 'how much...matters', 'the value of'],
  'as a result': ['so', 'because of this', 'that led to'],
  'on the other hand': ['but', 'then again', 'at the same time'],
  'in other words': ['basically', 'put simply', 'meaning'],
  'it is evident that': ['clearly', 'it\'s clear that', 'you can see that'],
  'it is clear that': ['clearly', 'obviously', 'you can tell'],
};

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function replaceAIVocabulary(text: string): string {
  let result = text;

  for (const [phrase, replacements] of Object.entries(AI_PHRASES_MAP)) {
    const regex = new RegExp(phrase, 'gi');
    result = result.replace(regex, () => randomPick(replacements));
  }

  for (const [word, replacements] of Object.entries(AI_WORDS_MAP)) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    result = result.replace(regex, (match) => {
      const replacement = randomPick(replacements);
      return match[0] === match[0].toUpperCase()
        ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
        : replacement;
    });
  }

  return result;
}

export function injectStyleMarkers(text: string, style: StyleArchetype): string {
  let result = text;

  if (style === 'casual' || style === 'student') {
    result = result
      .replace(/\bdo not\b/gi, "don't")
      .replace(/\bcannot\b/gi, "can't")
      .replace(/\bwill not\b/gi, "won't")
      .replace(/\bshould not\b/gi, "shouldn't")
      .replace(/\bwould not\b/gi, "wouldn't")
      .replace(/\bcould not\b/gi, "couldn't")
      .replace(/\bit is\b/gi, "it's")
      .replace(/\bthat is\b/gi, "that's")
      .replace(/\bthey are\b/gi, "they're")
      .replace(/\bwe are\b/gi, "we're")
      .replace(/\byou are\b/gi, "you're");
  }

  return result;
}
