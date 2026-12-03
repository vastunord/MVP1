import { expect, test } from "@playwright/test";

type SpeechFixture = Window & {
  dictationFixture: {
    fail: (error: string) => void;
    transcript: (value: string) => void;
    stale: (value: string) => void;
    remove: () => void;
  };
};

for (const path of ["/en", "/en/contact"]) {
  test(`dictation preserves the draft, owns Escape and clears stale notices · ${path}`, async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      class Speech {
        lang = "";
        onerror: ((event: { error: string }) => void) | null = null;
        onresult: ((event: { results: [{ isFinal: true; 0: { transcript: string } }] }) => void) | null = null;
        onend: (() => void) | null = null;
        start() { setActive(this); }
        abort() { this.onend?.(); }
        stop() {
          const result = this.onresult;
          const end = this.onend;
          stale = (text) => { result?.(speech(text)); end?.(); };
          end?.();
        }
      }
      function speech(transcript: string): Parameters<NonNullable<Speech["onresult"]>>[0] {
        return { results: [{ isFinal: true, 0: { transcript } }] };
      }
      let active: Speech;
      function setActive(recognition: Speech) { active = recognition; }
      let stale: ((text: string) => void) | undefined;
      Object.defineProperty(window, "SpeechRecognition", { value: Speech, configurable: true });
      Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined, configurable: true });
      (window as unknown as SpeechFixture).dictationFixture = {
        fail: (error) => active.onerror?.({ error }),
        transcript: (text) => active.onresult?.(speech(text)),
        stale: (text) => stale?.(text),
        remove: () => Object.defineProperty(window, "SpeechRecognition", { value: undefined }),
      };
      localStorage.setItem("vn-cookie-choices", JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), statistics: false, marketing: false }));
    });
    await page.goto(path, { waitUntil: "networkidle" });
    const contact = path.endsWith("contact");
    const editor = page.locator(contact ? "#contact-form textarea" : "#home-brief");
    const control = page.locator(contact ? ".contact-dictation" : ".composer-mic");
    const mic = control.getByRole("button");
    const status = control.getByRole("status");
    await editor.fill("Keep my draft");
    await mic.click();
    await expect(mic).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => (window as unknown as SpeechFixture).dictationFixture.fail("not-allowed"));
    await expect(status).toHaveText(/access was denied/);
    await page.clock.fastForward(3_000);
    await mic.click();
    await expect(status).toHaveText("Listening…");
    await page.evaluate(() => (window as unknown as SpeechFixture).dictationFixture.fail("network"));
    await page.clock.fastForward(1_200);
    await expect(status).toHaveText(/Microphone unavailable/);
    await editor.press("Escape");
    await expect(status).toBeEmpty();
    await expect(editor).toHaveValue("Keep my draft");
    await mic.click();
    await page.clock.fastForward(5_000);
    await expect(mic).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => (window as unknown as SpeechFixture).dictationFixture.transcript("with dictation"));
    await mic.click();
    await expect(status).toHaveText(/Dictation stopped/);
    await expect(editor).toHaveValue("Keep my draft with dictation");
    await mic.click();
    await page.evaluate(() => (window as unknown as SpeechFixture).dictationFixture.stale("obsolete speech"));
    await expect(mic).toHaveAttribute("aria-pressed", "true");
    await expect(editor).toHaveValue("Keep my draft with dictation");
    await mic.click();
    await page.clock.fastForward(4_100);
    await expect(status).toBeEmpty();
    await page.evaluate(() => (window as unknown as SpeechFixture).dictationFixture.remove());
    await mic.click();
    await expect(status).toHaveText(/unavailable in this browser/);
    await expect(editor).toHaveValue("Keep my draft with dictation");
  });
}
