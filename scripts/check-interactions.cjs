const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  let ok = true;

  // --- Heading responsive sizes ---
  const sizes = {};
  for (const width of [320, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    sizes[width] = await page.evaluate(() => {
      const h1 = document.querySelector("h1");
      return h1 ? getComputedStyle(h1).fontSize : null;
    });
    await page.close();
  }
  console.log("Headline font sizes:", JSON.stringify(sizes));
  if (sizes[320] !== "40px" || sizes[768] !== "52px" || sizes[1280] !== "76px") ok = false;

  // --- Sticky navbar ---
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForTimeout(300);
    const pos = await page.evaluate(() => getComputedStyle(document.querySelector("header")).position);
    console.log("Navbar position:", pos);
    if (pos !== "sticky") ok = false;
    await page.close();
  }

  // --- Mobile sheet menu ---
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 200));
    });
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });

    const menuBtn = page.locator('button[aria-label="Open menu"]');
    console.log("Mobile menu button visible:", await menuBtn.isVisible());
    if (!(await menuBtn.isVisible())) ok = false;

    await menuBtn.click();
    await page.waitForTimeout(900);
    const dialog = page.locator('[role="dialog"]');
    const dialogVisible = await dialog.isVisible();
    console.log("Sheet dialog visible:", dialogVisible);
    if (!dialogVisible) ok = false;

    const featuresLink = dialog.getByRole("link", { name: "Features" });
    console.log("Sheet has Features link:", await featuresLink.isVisible());
    if (!(await featuresLink.isVisible())) ok = false;

    // Close via nav link click
    await featuresLink.click();
    await page.waitForTimeout(900);
    const dialogGone = (await dialog.count()) === 0 || !(await dialog.isVisible());
    console.log("Sheet closed after link click:", dialogGone);
    if (!dialogGone) ok = false;

    if (errors.length) {
      console.log("Mobile console/page errors:", JSON.stringify(errors));
      ok = false;
    }
    await page.close();
  }

  // --- Mobile sheet CTA navigation ---
  {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.locator('button[aria-label="Open menu"]').click();
    await page.waitForTimeout(900);
    const dialog = page.locator('[role="dialog"]');
    await dialog.getByRole("link", { name: "Get Started" }).click();
    await page.waitForTimeout(900);
    console.log("Sheet Get Started -> URL:", page.url());
    if (!page.url().includes("/sign-up")) ok = false;
    await page.close();
  }

  // --- Desktop hero CTA ---
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Start Applying Free" }).click();
    await page.waitForTimeout(900);
    console.log("Hero CTA -> URL:", page.url());
    if (!page.url().includes("/sign-up")) ok = false;
    await page.close();
  }

  // --- Auth routes ---
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto("http://localhost:3000/sign-in", { waitUntil: "networkidle" });
    console.log("Sign-in renders:", (await page.getByText("Welcome back").count()) > 0);
    await page.goto("http://localhost:3000/dashboard", { waitUntil: "networkidle" });
    console.log("Dashboard (unauth) redirects to:", page.url());
    if (!page.url().includes("/sign-in")) ok = false;
    await page.close();
  }

  // --- Anchor navigation ---
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.locator('a[href="#pricing"]').first().click();
    await page.waitForTimeout(700);
    const top = await page.evaluate(() => {
      const el = document.querySelector("#pricing");
      return el ? Math.round(el.getBoundingClientRect().top) : null;
    });
    console.log("#pricing top after nav click:", top);
    if (top === null || top > 120) ok = false;
    await page.close();
  }

  await browser.close();
  console.log(ok ? "\nFUNCTIONAL CHECKS PASSED" : "\nFUNCTIONAL ISSUES FOUND");
  process.exit(ok ? 0 : 1);
})();
