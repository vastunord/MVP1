"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import type {
  personalAllowance,
  usageHistory,
} from "@/server/personal-account";
import { AllowanceSummary, resultHref, stateLabel } from "./personal-workspace";
import { usageOutcome } from "@/lib/usage-outcome";

type Usage = Awaited<ReturnType<typeof usageHistory>> & {
  allowance: Awaited<ReturnType<typeof personalAllowance>>;
};
export function AccountUsage({ locale,revision }: { locale: Locale;revision:number }) {
  const en = locale === "en",
    t = (nb: string, eng: string) => (en ? eng : nb);
  const [days, setDays] = useState(30),
    [page, setPage] = useState(0),
    [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; data: Usage | null }>();
  const key = [days, page, retry,revision].join("-");
  useEffect(() => {
    const controller = new AbortController();
    fetch(
      "/api/account/usage?" +
        new URLSearchParams({ days: String(days), page: String(page) }),
      { signal: controller.signal, cache: "no-store" },
    )
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data: Usage = await response.json();
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, data: null });
      });
    return () => controller.abort();
  }, [days, page, key]);
  const data = result?.key === key ? result.data : undefined;
  const fmt = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "Europe/Oslo",
  });
  return (
    <section className="ac-workspace">
      <h2>{t("Kreditter og bruk", "Credits and usage")}</h2>
      <div
        className="ac-links"
        role="group"
        aria-label={t("Periode", "Period")}
      >
        {[7, 30, 90].map((n) => (
          <button
            key={n}
            aria-pressed={days === n}
            onClick={() => {
              setDays(n);
              setPage(0);
            }}
          >
            {n} {t("dager", "days")}
          </button>
        ))}
      </div>
      {data === undefined ? (
        <p role="status">
          {t("Henter saldo og aktivitet …", "Loading balance and activity …")}
        </p>
      ) : data === null ? (
        <p role="alert">
          {t("Kunne ikke hente saldoen.", "Could not load your balance.")}{" "}
          <button onClick={() => setRetry((v) => v + 1)}>
            {t("Prøv igjen", "Try again")}
          </button>
        </p>
      ) : (
        <>
          <AllowanceSummary balance={data.allowance} en={en} />
          <div className="ac-card">
            <h3>{t("Daglig bruk", "Daily usage")}</h3>
            {data.points.length === 0 ? (
              <p>
                {t(
                  "Ingen registrert bruk i perioden.",
                  "No recorded usage in this period.",
                )}
              </p>
            ) : (
              <table className="ac-chart">
                <caption>
                  {t(
                    "Bildeenheter per dag · Oslo",
                    "Image units per day · Oslo",
                  )}
                </caption>
                <thead>
                  <tr>
                    <th>{t("Dato", "Date")}</th>
                    <th>{t("Brukt", "Used")}</th>
                    <th>{t("Reservert", "Held")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.points.map((p) => (
                    <tr key={p.day}>
                      <th>{fmt.format(new Date(p.day + "T12:00:00Z"))}</th>
                      <td>
                        <meter
                          aria-hidden="true"
                          value={p.used}
                          min={0}
                          max={Math.max(1, ...data.points.map((d) => d.used))}
                        />{" "}
                        {p.used}
                      </td>
                      <td>{p.held}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="ac-card">
            <h3>{t("Aktivitet", "Activity")}</h3>
            {!data.rows.length && (
              <p>
                {t(
                  "Ingen bildejobber i perioden.",
                  "No renders in this period.",
                )}
              </p>
            )}
            {data.rows.map((r) => {
              const test = r.source === "ACCEPTANCE";
              const sponsored = r.source === "NONCOMMERCIAL";
              const outcome = usageOutcome(r);
              return (
                <div className="ac-row" key={r.jobId}>
                  <div>
                    <strong>{t("Bildejobb", "Render")}</strong>
                    <small>
                      {sponsored ? t("Dekket av Vastu Nord", "Covered by Vastu Nord") : test
                        ? t("Godkjent testkvote", "Authorized test allowance")
                        : t("Kjøpt kvote", "Purchased allowance")}
                    </small>
                    <small>
                      {fmt.format(new Date(r.createdAt))} · {r.jobId}
                    </small>
                  </div>
                  <div>
                    {sponsored ? t("0 personlige enheter", "0 personal units") : outcome === "used"
                      ? "−1"
                      : outcome === "held"
                        ? t("1 reservert", "1 held")
                        : outcome === "released" ? t("0 · frigitt", "0 · released") : t("Avventer avklaring", "Awaiting confirmation")}
                    <small>
                      {stateLabel(r.state, en)}
                      {test && r.settlement === "REFUNDED"
                        ? " · " +
                          t(
                            "Refundert, testforsøk brukt",
                            "Refunded, test attempt used",
                          )
                        : ""}
                    </small>
                    {r.state === "SUCCEEDED" && (
                      <Link href={resultHref(r.projectId, r.jobId)}>
                        {t("Åpne resultat", "Open result")}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
            {(page > 0 || data.more) && (
              <nav className="ac-links">
                <button disabled={!page} onClick={() => setPage((p) => p - 1)}>
                  {t("Forrige", "Previous")}
                </button>
                <button
                  disabled={!data.more}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t("Neste", "Next")}
                </button>
              </nav>
            )}
          </div>
        </>
      )}
    </section>
  );
}
