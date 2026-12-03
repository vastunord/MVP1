import { test } from "node:test";
import assert from "node:assert/strict";
import {
  askPrana,
  obviousMisuse,
  pranaRedirect,
  pranaSettings,
  validQuestion,
} from "../src/server/prana.ts";

const development = {
  APP_ENV: "development",
  GroqAPI: "fixture",
  AzureProjectEndPoint: "https://fixture.services.ai.azure.com/api/projects/test",
  AZURE_OPENAI_DEPLOYMENT: "test-model",
  BETTER_AUTH_URL: "http://127.0.0.1:3100",
};
test("Groq uses the server credential and the matching environment origin", () => {
  assert.equal(pranaSettings(development)?.origin, development.BETTER_AUTH_URL);
  assert.equal(
    pranaSettings({
      ...development,
      APP_ENV: "preview",
      VERCEL_ENV: "preview",
      VERCEL_URL: "vastunord-fixture.vercel.app",
    })?.origin,
    "https://vastunord-fixture.vercel.app",
  );
  for (const config of [
    { GroqAPI: "" },
    { BETTER_AUTH_URL: "https://example.org/path" },
    { APP_ENV: "preview" },
    { APP_ENV: "production", VERCEL_ENV: "production" },
    { APP_ENV: "development", VERCEL_ENV: "production" },
  ])
    assert.equal(pranaSettings({ ...development, ...config }), null);
  assert(!validQuestion("  "));
  assert(!validQuestion("x".repeat(601)));
  assert(validQuestion("Hva er god stuebelysning?"));
  assert(obviousMisuse("That fucking room"));
  assert(!obviousMisuse("What is a good countertop material?"));
});

const consultation = {
  question: "Can I soften the light in my home?",
  language: "en" as const,
  key: "fixture",
  notes: "Use layered light.",
};
test("Groq accepts the alternate protected binding and rejects unrelated provider keys", () => {
  assert.equal(pranaSettings({...development, GroqAPI: "", GROQ_API_KEY: "fixture"})?.key, "fixture");
  assert.equal(pranaSettings({...development, GroqAPI: "xai-fixture"}), null);
});
function respond(
  kind: string,
  sentences: string[],
  observe?: (request: RequestInit) => void,
): typeof fetch {
  return async (url, init) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    observe?.(init!);
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify({ kind, sentences }) },
        },
      ],
    });
  };
}
test("a short provider answer uses a server-side key, private single-turn input and the published guidance", async () => {
  const answer = "Bounce light from a floor lamp off a pale wall.";
  const result = await askPrana(
    consultation,
    respond("home", [answer], (init) => {
      const sent = JSON.parse(String(init.body));
      assert.equal(sent.response_format.type, "json_schema");
      assert.equal(sent.messages.length, 2);
      assert.deepEqual(sent.messages[1], {
        role: "user",
        content: consultation.question,
      });
      assert.equal(sent.model, "openai/gpt-oss-20b");
      assert.ok(sent.messages[0].content.includes(consultation.notes));
      assert.ok(!sent.messages[0].content.includes(consultation.question));
    }),
  );
  assert.deepEqual(result, { kind: "home", answer });
});
test("off-topic, abusive and unsafe replies use polite localized redirects", async () => {
  for (const kind of ["outside", "abuse", "unsafe"] as const) {
    const result = await askPrana(
      { ...consultation, language: "nb-NO" },
      respond(kind, ["untrusted provider text"]),
    );
    assert.deepEqual(result, pranaRedirect(kind, "nb-NO"));
    assert(!result.answer.includes("untrusted"));
  }
});
test("overlong, malformed or unavailable answers do not become chat replies", async () => {
  for (const result of [
    respond("home", ["First. Second. Third. Fourth."]),
    respond("home", ["word ".repeat(77)]),
    respond("home", ["Read https://example.com"]),
    respond("other", []),
    async () => new Response(null, { status: 429 }),
  ]) {
    await assert.rejects(askPrana(consultation, result));
  }
});
test("Studio uses the same provider and requests a brief rewrite preserving visitor constraints", async () => {
  const result = await askPrana(
    { ...consultation, mode: "improve" },
    respond("home", ["Keep the oak floor and warm light."], (request) => {
      const { messages } = JSON.parse(String(request.body));
      assert.match(messages[0].content, /Preserve requested room/);
      assert.equal(messages[1].content, consultation.question);
    }),
  );
  assert.equal(result.answer, "Keep the oak floor and warm light.");
});

test("contact editing preserves the visitor as author and never inherits the adviser conversation", async () => {
  const examples = [
    {language:"en" as const, question:"i need help my render wont download can you help me", answer:"I need help downloading my render. Could you help me resolve this?", instruction:"Reply in English."},
    {language:"nb-NO" as const, question:"jeg får ikke lastet ned bildet mitt kan dere hjelpe", answer:"Jeg får ikke lastet ned bildet mitt. Kan dere hjelpe meg?", instruction:"Reply in Norwegian Bokmål."},
  ];
  for (const example of examples) {
    const result = await askPrana(
      {...consultation, question:example.question, language:example.language, mode:"improve", enquiry:true, notes:"Adviser-only editorial context"},
      respond("home", [example.answer], request => {
        const {messages} = JSON.parse(String(request.body));
        assert.equal(messages.length, 2);
        assert.deepEqual(messages[1], {role:"user", content:example.question});
        assert.match(messages[0].content, /visitor is the author and VastuNord is the recipient/);
        assert.match(messages[0].content, /Keep their questions as questions addressed to VastuNord/);
        assert.match(messages[0].content, /Do not answer the enquiry/);
        assert.match(messages[0].content, /Correct grammar, spelling and punctuation/);
        assert.ok(messages[0].content.includes(example.instruction));
        assert.doesNotMatch(messages[0].content, /Ask one focused clarifying question|home adviser|Adviser-only editorial context/);
      }),
    );
    assert.deepEqual(result, {kind:"home", answer:example.answer});
  }
});

test("contact editing retains longer enquiries while ordinary replies keep their short limits", async () => {
  const sentences = [
    "I am planning to renovate my kitchen and would like to keep the existing oak floor and window positions.",
    "Could you help me compare warm ivory cabinets with muted sage cabinets before I choose the finishes?",
    "I also need room for a small dining table, but I do not want to move the door or reduce the walkway.",
    "My saved visualization is available in the gallery, although I have not been able to download the original file.",
    "Could you explain how I can download it and whether I should provide a second photograph of the kitchen?",
  ];
  const question = sentences.join(" ");
  assert.ok(question.split(/\s+/u).length > 65);
  const result = await askPrana(
    {...consultation,question,mode:"improve",enquiry:true},
    respond("home",sentences,request=>{
      const sent = JSON.parse(String(request.body));
      assert.equal(sent.max_completion_tokens,2400);
      assert.match(sent.messages[0].content,/do not summarize or omit details/);
      assert.doesNotMatch(sent.messages[0].content,/65 words|one to three/);
    }),
  );
  assert.equal(result.answer,question);
  for (const mode of [undefined,"improve"] as const) {
    await assert.rejects(askPrana({...consultation,mode},respond("home",sentences,request=>{
      assert.equal(JSON.parse(String(request.body)).max_completion_tokens,900);
    })),/Invalid response/);
  }
  await assert.rejects(askPrana({...consultation,mode:"improve",enquiry:true},respond("home",["a".repeat(4001)])),/Invalid response/);
  await assert.rejects(askPrana({...consultation,mode:"improve",enquiry:true},respond("home",["a".repeat(2000),"b".repeat(2000)])),/Invalid response/);
  const content = JSON.stringify({kind:"home",sentences});
  await assert.rejects(askPrana({...consultation,mode:"improve",enquiry:true},async()=>
    Response.json({choices:[{finish_reason:"length",message:{content}}]})),/Incomplete response/);
});

test("controlled Production consultation requires the canonical origin and explicit switches", () => {
  const release = {
    ...development, APP_ENV: "production", VERCEL_ENV: "production", PRANA_ENABLED: "true",
    AUTH_ENABLED: "true", BETTER_AUTH_URL: "https://vastunord-web.vercel.app",
  };
  assert.equal(pranaSettings(release)?.origin, release.BETTER_AUTH_URL);
  assert.equal(pranaSettings({ ...release, AUTH_ENABLED: "false" })?.origin, release.BETTER_AUTH_URL);
  for (const changed of [{ PRANA_ENABLED: "false" }, { PRANA_ENABLED: undefined },
    { BETTER_AUTH_URL: "https://other.vercel.app" }, { VERCEL_ENV: "preview" }, { GroqAPI: "" }])
    assert.equal(pranaSettings({ ...release, ...changed }), null);
});

test("Groq rate limit and timeout never automatically resend the question", async () => {
  for (const fail of [async () => new Response(null, { status: 429 }), async () => { throw new DOMException("Timed out", "TimeoutError"); }]) {
    let requests = 0;
    await assert.rejects(askPrana(consultation, async (_url, init) => {
      requests++;
      assert.equal(init?.redirect, "error");
      assert.ok(init?.signal instanceof AbortSignal);
      return fail();
    }));
    assert.equal(requests, 1);
  }
});

test("both modes buffer and reject truncated or oversized provider replies", async () => {
  for (const mode of [undefined, "improve"] as const) {
    for (const finish_reason of ["length", null]) {
      const content = JSON.stringify({kind:"home",sentences:["Use a shaded reading lamp."]});
      await assert.rejects(askPrana({...consultation,mode}, async () =>
        Response.json({choices:[{finish_reason,message:{content}}]})), /Incomplete response/);
    }
    await assert.rejects(askPrana({...consultation,mode}, async () => new Response("x".repeat(32_769))), /Invalid provider response/);
    await assert.rejects(askPrana({...consultation,mode}, respond("home",["word ".repeat(66)])));
  }
});
