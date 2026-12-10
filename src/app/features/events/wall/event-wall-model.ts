export interface WallAccess {
  readonly kind: 'host' | 'guest' | 'participant';
  readonly id: string;
}

export interface EventCommentData {
  readonly id: string;
  readonly authorType: 'HOST' | 'GUEST';
  readonly authorName: string;
  readonly text: string;
  readonly createdAt: string;
  readonly canDelete: boolean;
}

export interface EventCommentPage {
  readonly items: readonly EventCommentData[];
  readonly nextCursor: string | null;
  readonly canPost: boolean;
}

export const commentLimit = 500;

export function commentDraft(raw: string) {
  const withLineBreaks = raw.replace(/\r\n?/g, '\n');
  // Match Java's isWhitespace or isSpaceChar, including nonbreaking spaces.
  const text = withLineBreaks.replace(/^[\p{Z}\t\n\v\f\u001c-\u001f]+|[\p{Z}\t\n\v\f\u001c-\u001f]+$/gu, '');
  const length = [...text].length;
  const hasInvalidCharacters = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(withLineBreaks);
  return { text, length, hasInvalidCharacters };
}

// Keep the server's descending order (creation instant, then UUID), including replays from older pages.
export function mergeComments(current: readonly EventCommentData[], incoming: readonly EventCommentData[]): EventCommentData[] {
  const byId = new Map(current.map((comment) => [comment.id, comment]));
  for (const comment of incoming) byId.set(comment.id, comment);
  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}
