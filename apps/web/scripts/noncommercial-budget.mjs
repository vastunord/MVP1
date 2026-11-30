// Protected operator only. A normal application build cannot originate an allowance.
export const fundingFields = [
  "MNML_NONCOMMERCIAL_BUDGET_ID", "MNML_NONCOMMERCIAL_MAX_ATTEMPTS",
  "MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD", "MNML_NONCOMMERCIAL_STARTS_AT", "MNML_NONCOMMERCIAL_EXPIRES_AT",
];

export class FundingConflict extends Error {}

function positiveInteger(value, maximum) {
  if (typeof value !== "string" || !/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > maximum)
    throw new FundingConflict("Explicit finite funding caps are required.");
  return BigInt(value);
}

function utcInstant(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value))
    throw new FundingConflict("Funding dates require absolute UTC timestamps.");
  const date = new Date(value);
  const expected = value.includes(".") ? value : value.replace("Z",".000Z");
  if (!Number.isFinite(+date) || date.toISOString() !== expected)
    throw new FundingConflict("Invalid UTC funding date.");
  return date.toISOString();
}

export function readFundingTerms(env) {
  const id = env.MNML_NONCOMMERCIAL_BUDGET_ID;
  if (typeof id !== "string" || !/^noncommercial-[\w-]{1,66}$/.test(id) ||
      id === env.MNML_RETAIL_BUDGET_ID || id === env.MNML_TEST_CAMPAIGN_ID)
    throw new FundingConflict("Shared budget requires a distinct noncommercial identifier.");
  const attempts = positiveInteger(env.MNML_NONCOMMERCIAL_MAX_ATTEMPTS,2147483647n);
  const cap = positiveInteger(env.MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD,9223372036854775807n);
  const starts = utcInstant(env.MNML_NONCOMMERCIAL_STARTS_AT);
  const ends = utcInstant(env.MNML_NONCOMMERCIAL_EXPIRES_AT);
  if (starts >= ends || cap < 99000n)
    throw new FundingConflict("Shared budget has an invalid window or insufficient unit capacity.");
  return {id, attempts:Number(attempts), cap:cap.toString(), starts, ends};
}

export async function provisionNoncommercialBudget(client, env) {
  const {id, attempts, cap, starts, ends} = readFundingTerms(env);
  const args = [id, starts, ends, attempts, cap];
  await client.query("BEGIN");
  try {
    const inserted = await client.query(`INSERT INTO public."RetailSupplierBudget"
      (id,active,"startsAt","endsAt","maxAttempts","maxMicrousd","maxUnitMicrousd")
      SELECT $1,true,$2::timestamptz,$3::timestamptz,$4::int,$5::bigint,99000
      WHERE $3::timestamptz>now() ON CONFLICT (id) DO NOTHING RETURNING id`,args);
    const {rows:[row]} = await client.query(`SELECT active AND "startsAt"=$2::timestamptz AND "endsAt"=$3::timestamptz
      AND "endsAt">now() AND "maxAttempts"=$4::int AND "maxMicrousd"=$5::bigint AND "maxUnitMicrousd"=99000 AS matches
      FROM public."RetailSupplierBudget" WHERE id=$1 FOR SHARE`,args);
    if (!row?.matches) throw new FundingConflict("Shared budget is expired, inactive or differs from the authorized terms. Existing records preserved.");
    await client.query("COMMIT");
    return inserted.rows.length ? "Created within approved caps." : "Existing approved funding verified.";
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

export async function restrictedSupplierLedger(client) {
  const {rows:[row]} = await client.query(`SELECT
    NOT has_any_column_privilege(current_user,'public."RetailSupplierBudget"','INSERT') AND
    NOT has_table_privilege(current_user,'public."RetailSupplierBudget"','DELETE,TRUNCATE') AND
    NOT EXISTS (SELECT FROM unnest(ARRAY['active','startsAt','endsAt','maxAttempts','maxMicrousd','maxUnitMicrousd']) col
      WHERE has_column_privilege(current_user,'public."RetailSupplierBudget"',col,'UPDATE')) AND
    NOT has_table_privilege(current_user,'public."RetailSupplierAttempt"','DELETE,TRUNCATE') AND
    NOT EXISTS (SELECT FROM unnest(ARRAY['jobId','budgetId','reservedMicrousd']) col
      WHERE has_column_privilege(current_user,'public."RetailSupplierAttempt"',col,'UPDATE')) AS restricted`);
  return row?.restricted === true;
}
