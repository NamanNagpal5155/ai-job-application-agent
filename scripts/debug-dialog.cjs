const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await page.locator('button[aria-label="Open menu"]').click();
  await page.waitForTimeout(1000);

  const dump = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const els = dialog.querySelectorAll("a");
    return Array.from(els).map((el) => {
      const attrs = {};
      for (const a of el.attributes) attrs[a.name] = a.value;
      return { text: el.textContent.trim(), attrs };
    });
  });
  console.log(JSON.stringify(dump, null, 2));
  await browser.close();
})();
