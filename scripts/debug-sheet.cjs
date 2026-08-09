const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") console.log("CONSOLE:", m.type(), m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0, 300)));

  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });

  const btn = page.locator('button[aria-label="Open menu"]');
  console.log("menu button count:", await btn.count());
  await btn.first().click();
  await page.waitForTimeout(1200);

  const state = await page.evaluate(() => {
    const popups = document.querySelectorAll('[data-slot="sheet-content"], [role="dialog"]');
    const sheets = [];
    popups.forEach((p) => {
      const s = getComputedStyle(p);
      sheets.push({ tag: p.tagName, cls: (p.className || "").toString().slice(0, 80), display: s.display, opacity: s.opacity, transform: s.transform, rect: p.getBoundingClientRect().width });
    });
    return {
      sheets,
      bodyOverflow: getComputedStyle(document.body).overflow,
      html: document.body.innerHTML.includes("How it works"),
      backdropCount: document.querySelectorAll('[data-slot="sheet-overlay"]').length,
    };
  });
  console.log(JSON.stringify(state, null, 2));

  await browser.close();
})();
