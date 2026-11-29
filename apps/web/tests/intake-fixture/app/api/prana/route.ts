import { parsePranaHistory } from "@/lib/prana-conversation";

// Local visual fixture only. This handler never calls an AI provider.
export async function POST(request: Request) {
  const body = await request.json();
  const history = parsePranaHistory(body.history);
  if (!history || typeof body.question !== "string")
    return Response.json({ status: "invalid" }, { status: 400 });
  if (body.question === "fixture-error")
    return Response.json({ status: "unavailable" }, { status: 503 });
  if (body.question === "fixture-slow")
    await new Promise((resolve) => setTimeout(resolve, 4000));
  return Response.json({
    kind: "home",
    answer:
      body.language === "en"
        ? history.length
          ? "Fixture follow-up: Oak can carry the warmer palette we discussed. Would you like to explore lighting next?"
          : "Fixture answer: A warm reading room can use soft light and natural materials. Do you prefer oak furniture?"
        : history.length
          ? "Prøvesvar: Eik kan videreføre den varme paletten vi snakket om. Vil du utforske belysning videre?"
          : "Prøvesvar: Et varmt leserom kan ha mykt lys og naturmaterialer. Foretrekker du møbler i eik?",
  });
}
