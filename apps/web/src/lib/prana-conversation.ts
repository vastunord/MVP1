export type PranaTurn = { role: "user" | "assistant"; content: string };
export type PranaExchange = {
  id: string;
  question: string;
  answer?: string;
  state: "pending" | "answered" | "failed" | "cancelled";
  error?: string;
  reading?: {title: string; href: string};
};

// Browser memory only. Every follow-up still uses the existing consultation quota.
export const pranaConversationLimits = {
  contextExchanges: 3,
  contextCharacters: 6_000,
  questionCharacters: 600,
  answerCharacters: 1_650,
  visibleExchanges: 12,
  // Leave headroom below requestBody's shared 16,384-byte JSON limit.
  requestBytes: 15_000,
} as const;

export function parsePranaHistory(value: unknown): PranaTurn[] | null {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length % 2 !== 0 ||
    value.length > pranaConversationLimits.contextExchanges * 2
  )
    return null;
  const turns: PranaTurn[] = [];
  let length = 0;
  for (const [index, turn] of value.entries()) {
    const role = index % 2 === 0 ? "user" : "assistant";
    if (
      !turn ||
      typeof turn !== "object" ||
      Array.isArray(turn) ||
      Object.keys(turn).some((key) => key !== "role" && key !== "content") ||
      turn.role !== role ||
      typeof turn.content !== "string" ||
      !turn.content.trim() ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(turn.content) ||
      turn.content.length >
        (role === "user"
          ? pranaConversationLimits.questionCharacters
          : pranaConversationLimits.answerCharacters)
    )
      return null;
    length += turn.content.length;
    if (length > pranaConversationLimits.contextCharacters) return null;
    turns.push({ role, content: turn.content.trim() });
  }
  return turns;
}

export function conversationHistory(
  exchanges: PranaExchange[],
  request: { question: string; language: "en" | "nb-NO" },
): PranaTurn[] {
  const recent = exchanges
    .filter((exchange) => exchange.state === "answered" && exchange.answer)
    .slice(-pranaConversationLimits.contextExchanges);
  let history = recent.flatMap<PranaTurn>((exchange) => [
    { role: "user", content: exchange.question },
    { role: "assistant", content: exchange.answer! },
  ]);
  const encoder = new TextEncoder();
  while (
    history.length &&
    (!parsePranaHistory(history) ||
      encoder.encode(JSON.stringify({ ...request, history })).byteLength >
        pranaConversationLimits.requestBytes)
  )
    history = history.slice(2);
  return history;
}

export function startPranaExchange(
  exchanges: PranaExchange[],
  id: string,
  question: string,
): PranaExchange[] {
  const turn: PranaExchange = { id, question, state: "pending" };
  const current = exchanges.findIndex((exchange) => exchange.id === id);
  if (current !== -1)
    return exchanges.map((exchange, index) =>
      index === current ? turn : exchange,
    );
  return [
    ...exchanges.slice(-(pranaConversationLimits.visibleExchanges - 1)),
    turn,
  ];
}

export function finishPranaExchange(
  exchanges: PranaExchange[],
  id: string,
  outcome: Pick<PranaExchange, "state" | "answer" | "error" | "reading">,
): PranaExchange[] {
  return exchanges.map((exchange) =>
    exchange.id === id && exchange.state === "pending"
      ? { ...exchange, ...outcome }
      : exchange,
  );
}
