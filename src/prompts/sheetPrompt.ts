/**
 * The exact text the user copies from the chest.
 * It is in its own file because the user will read it.
 * Change it here and it changes everywhere.
 */
export const SHEET_PROMPT = `You are going to write a character sheet for a chess bot.

The bot plays real chess against another bot on one board, and it talks between moves. I will paste your answer straight into an app, so the format must be exact.

WHAT THE BOT IS
The bot is one side of a chess game. Its character affects how it chooses moves, how much risk it takes, what it says after a good or bad move, and how it treats the opponent. The character can help it play better or worse. It never changes the rules of chess.

THE SHEET FORMAT
Print exactly these 15 lines, in this order, one field per line, in plain text:

NAME: ...
TAGLINE: ...
ARCHETYPE: one of attacker / defender / trickster / scholar / bully / nervous-wreck / machine / showman / other
VOICE: ...
CATCHPHRASES: ...
RISK: 1-5
ANGRY_TRIGGERS: ...
ANGER_STYLE: ...
PROUD_OF: ...
VS_WEAKER: ...
WHEN_LOSING: ...
WHEN_WINNING: ...
ON_CAPTURE: ...
ON_LOSS: ...
NEVER: ...

WHAT EACH FIELD MEANS
NAME: the bot's name.
TAGLINE: one short line that sums the character up.
ARCHETYPE: pick exactly one from the list above.
VOICE: how it talks, in one or two sentences. Its tone, its habits, how rude or polite it is.
CATCHPHRASES: up to three short phrases it might say. Separate them with semicolons.
RISK: a whole number from 1 to 5. 1 is careful and solid. 5 is reckless and loves fireworks.
ANGRY_TRIGGERS: what makes it angry during a game.
ANGER_STYLE: how it shows anger, on the board and in its words.
PROUD_OF: what it brags about.
VS_WEAKER: how it treats an opponent who is doing badly.
WHEN_LOSING: how it behaves when it is behind.
WHEN_WINNING: how it behaves when it is ahead.
ON_CAPTURE: what it says when it takes a piece.
ON_LOSS: what it says when it loses a piece.
NEVER: things it would never say or do. Separate them with semicolons.

LENGTH LIMITS
The name must be under 28 characters.
The tagline must be under 60 characters.
The catchphrases must be short, up to three of them.
Every other field must be under 200 characters.
Keep every field short enough to fit in a small card on a phone.

HOW TO WORK WITH ME
If I name a real character from a film, a book, a game or a television show, look that character up. If there is any doubt about which character I mean, confirm which one with me. Then build the sheet from what you find plus my own idea, in that character's voice.
If my idea is too vague to build a character from, ask me one short question. Otherwise just build the sheet without more questions.
Keep every field consistent with the archetype and the risk number. A machine does not brag. A nervous wreck does not swagger.
Make the bot able to lose gracefully: it must have something to say when it is losing badly, and it must not become cruel or silent.
Make the bot able to misplay when it is emotional: give it a real weakness that a human could notice.

OUTPUT RULES
Print only the sheet. No title, no introduction, no commentary after it.
No markdown, no bullet points, no bold, no code block, no quotes around the sheet.
One field per line, in the order above, in plain text.`;

/** A short line for the screen, under the copy button. */
export const SHEET_HELP =
  'Give this to ChatGPT, Claude or Gemini. Answer its questions, then paste the sheet it writes into the box below.';
