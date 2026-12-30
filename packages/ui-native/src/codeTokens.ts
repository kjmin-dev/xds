import { CODE_LANGUAGES } from "@acme/tokens";

export type CodeTokenKind = "comment" | "keyword" | "number" | "string";

/** A piece of code, with its kind where it is one that is colored. */
export type CodeToken = { readonly text: string; readonly kind?: CodeTokenKind };

const isDigit = (char: string) => char >= "0" && char <= "9";
/** Any letter beyond ASCII is one of a word, so that no name is cut at one. */
const isWord = (char: string) => /[\w$]/.test(char) || char > "\u007f";
const isSpace = (char: string) => /\s/.test(char);

/** Where a string that opens at `at` ends, or `undefined` for one that its line does not close. */
function stringEnd(
  code: string,
  at: number,
  quote: string,
  multiline: boolean,
): number | undefined {
  for (let i = at + quote.length; i < code.length; i++) {
    if (code[i] === "\\") i++;
    else if (code.startsWith(quote, i)) return i + quote.length;
    else if (code[i] === "\n" && !multiline) return undefined;
  }
  // Code that streams in is a string from its opening quote on.
  return multiline ? code.length : undefined;
}

/**
 * The code in pieces, those that are colored with their kind. It reads what every language of
 * `design/languages.json` has in common, not its grammar: a part it does not know stays plain, and
 * the pieces together are always the code itself. The other clients read it the same way, which
 * `design/language-cases.json` holds them to.
 */
export function codeTokens(code: string, language: string | undefined): CodeToken[] {
  const name = language?.trim().toLowerCase();
  const rules = CODE_LANGUAGES.find(({ names }) => name !== undefined && names.includes(name));
  if (!rules) return code ? [{ text: code }] : [];
  const keywords = new Set(rules.keywords);
  const [commentOpen, commentClose] = rules.blockComment;
  const tokens: CodeToken[] = [];
  let plain = 0;
  let at = 0;
  let inTag = false;
  const take = (kind: CodeTokenKind, end: number) => {
    if (at > plain) tokens.push({ text: code.slice(plain, at) });
    tokens.push({ text: code.slice(at, end), kind });
    at = end;
    plain = end;
  };
  const wordEnd = (from: number, more = "") => {
    let end = from;
    while (end < code.length && (isWord(code[end] ?? "") || more.includes(code[end] ?? ""))) end++;
    return end;
  };

  while (at < code.length) {
    const char = code[at] ?? "";
    const before = code[at - 1] ?? "\n";
    if (commentOpen && commentClose && code.startsWith(commentOpen, at)) {
      const close = code.indexOf(commentClose, at + commentOpen.length);
      take("comment", close < 0 ? code.length : close + commentClose.length);
      continue;
    }
    // A `#` in a word is part of it: `$#` in a shell, a fragment in an address.
    const comment = rules.lineComments.find((open) => code.startsWith(open, at));
    if (comment && (comment !== "#" || isSpace(before))) {
      const end = code.indexOf("\n", at);
      // A line that ends as on Windows keeps its end out of the comment.
      const last = end < 0 ? code.length : end;
      take("comment", code[last - 1] === "\r" ? last - 1 : last);
      continue;
    }
    if (rules.tags) {
      if (char === ">") inTag = false;
      const from = code.startsWith("</", at) ? at + 2 : at + 1;
      if (char === "<" && /[A-Za-z]/.test(code[from] ?? "")) {
        inTag = true;
        at = from;
        take("keyword", wordEnd(at, "-:."));
        continue;
      }
      // What is between the tags is text, with quotes and numbers of its own.
      if (!inTag) {
        at++;
        continue;
      }
    }
    const long = rules.multilineStrings.find((quote) => code.startsWith(quote, at));
    const quote = long ?? rules.strings.find((mark) => code.startsWith(mark, at));
    if (quote) {
      const end = stringEnd(code, at, quote, long !== undefined);
      if (end === undefined) at += quote.length;
      else take("string", end);
      continue;
    }
    if (isDigit(char)) {
      let end = wordEnd(at);
      while (code[end] === "." && isDigit(code[end + 1] ?? "")) end = wordEnd(end + 1);
      take("number", end);
      continue;
    }
    if (isWord(char) || char === "@" || char === "!") {
      const end = isWord(char) ? wordEnd(at) : wordEnd(at + 1, "-");
      const word = code.slice(at, end);
      // After a dot it is a name of something, whatever it says: `user.default`.
      if (before !== "." && keywords.has(rules.ignoreCase ? word.toLowerCase() : word)) {
        take("keyword", end);
      } else at = isWord(char) ? end : at + 1;
      continue;
    }
    at++;
  }
  if (at > plain) tokens.push({ text: code.slice(plain) });
  return tokens;
}
