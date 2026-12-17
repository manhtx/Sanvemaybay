import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { TermsPage, type TermsPageProps } from "./TermsPage";

function renderTermsPage(props: TermsPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/terms"] },
      createElement<TermsPageProps>(TermsPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"');
}

describe("TermsPage affiliate-commission and 0% Deal Score bias disclosure (R5)", () => {
  it("renders the Vietnamese affiliate-commission and 0% Deal Score non-bias disclosure", () => {
    const viTerms = LOCALE_DICTIONARIES.vi.authAndLegal.terms;
    const html = renderTermsPage({ locale: "vi" });

    expect(html).toContain(viTerms.affiliateDisclosureTitle);
    expect(html).toContain(viTerms.affiliateDisclosureBody);
    expect(html).toContain("affiliate");
    expect(html).toContain("hoa hồng");
    expect(html).toContain("không làm tăng giá vé");
    expect(html).toContain("0%");
    expect(html).toContain("Deal Score");
  });

  it("renders the English affiliate-commission and 0% Deal Score non-bias disclosure", () => {
    const enTerms = LOCALE_DICTIONARIES.en.authAndLegal.terms;
    const html = renderTermsPage({ locale: "en" });

    expect(html).toContain(enTerms.affiliateDisclosureTitle);
    expect(html).toContain(enTerms.affiliateDisclosureBody);
    expect(html).toContain("affiliate");
    expect(html).toContain("commission");
    expect(html).toContain("at no extra cost");
    expect(html).toContain("0%");
    expect(html).toContain("Deal Score");
  });
});
