import { PranaFixture } from "./prana-fixture";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  return <PranaFixture locale={params.lang === "en" ? "en" : "nb-NO"} />;
}
