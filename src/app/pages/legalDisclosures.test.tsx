import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { PrivacyPage } from "./PrivacyPage";
import { Root } from "./Root";

function renderWithRouter(element: ReturnType<typeof createElement>, initialEntry = "/privacy") {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [initialEntry] }, element),
  );
}

describe("Legal disclosures (R3 & R5)", () => {
  it("PrivacyPage lists all third-party sub-processors, cross-border transfer notice, exact retention windows, and AI disclaimer", () => {
    const html = renderWithRouter(createElement(PrivacyPage), "/privacy");

    for (const processor of ["Supabase", "Cloudflare Turnstile", "Resend", "Telegram", "GitHub"]) {
      expect(html).toContain(processor);
    }

    expect(html).toContain("xuyên biên giới");
    expect(html).toContain("ngoài lãnh thổ Việt Nam");

    for (const windowLabel of ["2 ngày", "7 ngày", "30 ngày", "90 ngày", "180 ngày"]) {
      expect(html).toContain(windowLabel);
    }
    expect(html).toContain("run_retention_cleanup");

    expect(html).toContain("AI");
    expect(html).toContain("thông tin tham khảo");
    expect(html).toContain("không phải là lời khuyên du lịch, tư vấn tài chính");
  });

  it("Root Footer displays a clear Vietnamese affiliate-commission disclosure alongside Terms and Privacy links", () => {
    const html = renderWithRouter(createElement(Root), "/");

    expect(html).toContain('href="/privacy"');
    expect(html).toContain("Quyền riêng tư");
    expect(html).toContain('href="/terms"');
    expect(html).toContain("Điều khoản");
    expect(html).toContain("liên kết đối tác");
    expect(html).toContain("hoa hồng");
    expect(html).toContain("không làm tăng giá vé");
  });
});
