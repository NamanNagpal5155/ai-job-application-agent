const { chromium } = require("playwright");
const fs = require("fs");

const widths = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

(async () => {
  const browser = await chromium.launch();
  fs.mkdirSync("screenshots", { recursive: true });

  let allOk = true;

  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const consoleErrors = [];
    const pageErrors = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);

    const result = await page.evaluate(() => {
      const doc = document.documentElement;
      const hasHScroll = doc.scrollWidth > doc.clientWidth + 1;
      const offenders = [];
      if (hasHScroll) {
        document.querySelectorAll("*").forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.right > doc.clientWidth + 1 || r.left < -1) {
            const id = el.id || el.className?.toString?.().slice(0, 60) || el.tagName;
            offenders.push(`${el.tagName}.${id} right=${Math.round(r.right)} left=${Math.round(r.left)}`);
          }
        });
      }
      return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, offenders: offenders.slice(0, 12) };
    });

    await page.screenshot({ path: `screenshots/landing-${width}.png`, fullPage: true });
    await page.screenshot({ path: `screenshots/landing-${width}-abovefold.png` });

    const overflow = result.scrollWidth > result.clientWidth + 1;
    if (overflow) allOk = false;
    console.log(`\n=== ${width}px ===`);
    console.log(`  scrollWidth=${result.scrollWidth} clientWidth=${result.clientWidth} ${overflow ? "HORIZONTAL OVERFLOW!" : "OK"}`);
    if (result.offenders.length) console.log(`  offenders: ${result.offenders.join(" | ")}`);
    if (consoleErrors.length) {
      allOk = false;
      console.log(`  console errors: ${consoleErrors.join(" | ")}`);
    }
    if (pageErrors.length) {
      allOk = false;
      console.log(`  page errors: ${pageErrors.join(" | ")}`);
    }

    await page.close();
  }

  await browser.close();
  console.log(`\n\n${allOk ? "ALL VIEWPORTS PASSED" : "ISSUES FOUND"}`);
  process.exit(allOk ? 0 : 1);
})();
