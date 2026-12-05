import Link from "next/link";
import { marketingResources } from "@/lib/marketing-resources";
import { publicHref, type Locale } from "@/lib/i18n";
import { Section } from "./marketing-elements";
import { FullPhoto } from "./photo-viewer";
import { KnowledgeReturn } from "./knowledge-return";

export function KnowledgeArticle({locale, page}:{locale:Locale;page:string}) {
  const t=(nb:string,en:string)=>locale==="en"?en:nb;
  {
    const { articles, categories } = marketingResources(locale);
    const article = articles.find(
      (a) => a.id === page.slice("resources/".length),
    );
    if (!article) return null;
    const relevance = (other: typeof article) => Number(other.tool === article.tool) * 3 + other.tags.filter(tag => article.tags.includes(tag)).length;
    const related = articles.filter(a => a.id !== article.id).sort((a,b) => relevance(b) - relevance(a)).slice(0, 2);
    return (
      <div className="mp-pages knowledge-article">
        <article className="resource-reader">
          <section className="mp-hero mp-split">
            <div className="mp-hero-inner"><div className="mp-copy">
              <p className="mp-kicker">{categories[article.tags[0]]}</p>
              <h1>{article.name}</h1><p>{article.intro}</p>
            <KnowledgeReturn locale={locale} className="mk-action secondary">
              {t("Alle guider", "All guides")}
            </KnowledgeReturn>
            </div><div className="mp-hero-photo"><FullPhoto en={locale==="en"} name={article.detailImage} title={article.name}/></div></div>
          </section>
          <Section>
            <div className="mp-article-body">
              <p>{article.body}</p>
              {article.compare && <><h2>{t("Sammenlign alternativene", "Compare the options")}</h2><p>{article.compare}</p></>}
              {article.limitation && <><h2>{t("Dette kan ikke bildet bekrefte", "What the image cannot confirm")}</h2><p>{article.limitation}</p></>}
              {article.nextStep && <><h2>{t("Neste steg", "Next step")}</h2><p>{article.nextStep}</p></>}

            </div>
          </Section>
        </article>
        <Section tone="sand">
          <h2>{t("Les videre", "Related reading")}</h2>
          <div className="mp-cards">{related.map(a=><article key={a.id}><h3><Link href={publicHref("/resources/"+a.id,locale)}>{a.name} <span aria-hidden="true">↗</span></Link></h3></article>)}</div>
        </Section>
      </div>
    );
  }
}
