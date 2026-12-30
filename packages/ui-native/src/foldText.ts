/**
 * Text as a search compares it: in lower case, without accents and with runs of white space as
 * one, so that "sao paulo" finds "São Paulo". The same as the web's in packages/ui-core.
 */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
