/**
 * Guard rails for table talk.
 * A persona must only talk like a person at the board: thoughts, feelings,
 * taunts, jokes and reactions. It must not narrate a chess plan, describe the
 * move it will play, or repeat prompt labels.
 */

const PLAN_PATTERNS: RegExp[] = [
  // "I'll answer with ...", "I will respond by ...", "I'm going to answer ..."
  /\bi(?:'ll|'d|\s+will|\s+shall|\s+am\s+going\s+to|'m\s+going\s+to|\s+plan\s+to|\s+intend\s+to|\s+want\s+to|\s+need\s+to|\s+should|\s+must|\s+can|\s+could)\s+(?:just\s+)?(?:answer|reply|respond)\b/i,
  // "I'll play ...", "I will take your queen", "I'll keep ...", "I can defend ..."
  /\bi(?:'ll|'d|\s+will|\s+shall|\s+am\s+going\s+to|'m\s+going\s+to|\s+plan\s+to|\s+intend\s+to|\s+want\s+to|\s+need\s+to|\s+should|\s+must|\s+can|\s+could|\s+won't|\s+will\s+not)\s+(?:just\s+)?(?:play|move|push|develop|castle|trade|capture|take|attack|defend|block|control|keep|hold|press|build|protect|sacrifice|exchange|advance|retreat|occupy|secure|win|open|close|use|bring|put|get|grab|fight|strike|punish|counter|meet|match|follow|mirror)\b/i,
  // "Let me play ...", "Time to take ..."
  /\b(?:let\s+me|let's|lets|time\s+to|i'm\s+gonna|im\s+gonna|gonna)\s+(?:just\s+)?(?:answer|reply|respond|play|move|push|develop|castle|trade|capture|take|attack|defend|block|control|keep|hold|build|protect|sacrifice|exchange|advance|open|close|use|bring|put|get|grab|fight|strike|punish|counter|meet|match)\b/i,
  // "keep the center", "control the centre", "hold the middle"
  /\b(?:keep|control|hold|dominate|command|own|secure|take|grab|fight\s+for|win)\s+(?:the\s+)?(?:center|centre|middle(?:\s+of\s+the\s+board)?)\b/i,
  // "I have an answer for that"
  /\b(?:i\s+have|i've\s+got|i\s+got)\s+an?\s+(?:answer|reply|response|plan|idea\s+for\s+(?:that|this))\b/i,
  // Engine and strategy words
  /\b(?:evaluation|evaluate|evaluating|material|suboptimal|centipawns?|positional|initiative|tempo|gambit|middlegame|midgame|endgame|development|develop(?:ing|ed|s)?\b|strat(?:egy|egic|egize)|tactics?|tactical|variation|calculation|advantage|disadvantage)\b/i,
  // "my next move", "my plan", "our strategy", "this opening", "the next move"
  /\b(?:my|our|this|next|the\s+next)\s+(?:next\s+)?(?:move|plan|strategy|line|opening|defen[cs]e|attack|idea)\b/i,
  // "the position is ..."
  /\bthe\s+position\b/i,
  // Squares and chess notation
  /\b[a-h][1-8]\b/,
  /\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8][+#]?)\b/,
  // Piece targets: "take your queen"
  /\b(?:take|win|capture|steal|grab)\s+(?:your|his|her|their)\s+(?:queen|king|rook|knight|bishop|pawn)\b/i,
  // Prompt labels and instructions bleeding into talk
  /\b(?:your\s+reply|the\s+conversation\s+so\s+far|the\s+moment|what\s+happened|one\s+or\s+two\s+short\s+sentences|in\s+your\s+own\s+voice|plain\s+text|nothing\s+else|talk\s+turn|do\s+not\s+describe|the\s+board\s+now|your\s+legal\s+moves|the\s+legal\s+moves|return\s+one\s+json|one\s+short\s+line)\b/i,
];

/** True when a line narrates a chess plan, uses engine talk, or echoes the prompt. */
export function looksLikeChessPlan(raw: string): boolean {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (text.length === 0) return false;
  return PLAN_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Clean a talk line before the player sees it.
 * Removes markdown, quotes, labels and stage directions.
 * Returns an empty string when the line is empty or narrates a chess plan.
 */
export function cleanTalkLine(raw: string): string {
  let text = raw
    .replace(/```[a-zA-Z]*\n?/g, '')
    .replace(/\r/g, '')
    .trim();
  if (text.length === 0) return '';

  const lines = text
    .split(/\n/)
    .map((line) => line.replace(/^(?:[-*•]\s+|#{1,6}\s+|>\s+)/, '').trim())
    .filter((line) => line.length > 0 && !/^\{.*\}$/.test(line));
  text = lines.join(' ');

  text = text
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '')
    // A speaker label at the start, such as "Dusk:" or "You:".
    .replace(
      /^(?:(?:your\s+reply|reply|say|answer|talk|output|assistant|you|the\s+player|human|player|opponent|[A-Z][\w'’.-]*(?:\s+[A-Z][\w'’.-]*){0,2})\s*[:\-–—]\s*)/,
      '',
    )
    .replace(/\s+/g, ' ')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .trim();

  if (text.length === 0) return '';
  if (looksLikeChessPlan(text)) return '';

  // Remove short stage directions like "(smiles)" or "*laughs*".
  const plain = text
    .replace(/\([^)]{1,40}\)/g, '')
    .replace(/\*[^*]{1,40}\*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .trim();

  if (plain.length === 0) return '';
  if (looksLikeChessPlan(plain)) return '';
  return plain;
}
