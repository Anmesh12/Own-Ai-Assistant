import { chromium, Browser, BrowserContext, Page } from "playwright";

export interface BrowserActionResult {
  success: boolean;
  action: string;
  url?: string;
  title?: string;
  details?: string;
  screenshot?: string; // base64 JPEG
  extractedData?: any;
  error?: string;
}

export class BrowserAgent {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private isInitializing: boolean = false;

  private async ensureBrowser(): Promise<Page> {
    if (this.page && !this.page.isClosed()) {
      return this.page;
    }

    if (this.isInitializing) {
      // Wait for initialization
      while (this.isInitializing) {
        await new Promise((r) => setTimeout(r, 100));
      }
      if (this.page && !this.page.isClosed()) return this.page;
    }

    this.isInitializing = true;
    try {
      if (!this.browser || !this.browser.isConnected()) {
        this.browser = await chromium.launch({
          headless: true,
          args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--window-size=1280,800"
          ]
        });
      }

      this.context = await this.browser.newContext({
        viewport: { width: 1280, height: 800 },
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        deviceScaleFactor: 1
      });

      this.page = await this.context.newPage();
      this.page.setDefaultTimeout(15000);
      this.page.setDefaultNavigationTimeout(20000);

      return this.page;
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Opens a webpage and waits for network idle / DOM content
   */
  public async open(url: string): Promise<BrowserActionResult> {
    try {
      const page = await this.ensureBrowser();
      const targetUrl = url.startsWith("http") ? url : `https://${url}`;
      
      console.log(`[BrowserAgent] Navigating to ${targetUrl}`);
      await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
      
      // Wait briefly for hydration
      await page.waitForTimeout(1000);

      const title = await page.title();
      const currentUrl = page.url();
      const screenshot = await this.captureScreenshot();

      return {
        success: true,
        action: "open",
        url: currentUrl,
        title,
        details: `Navigated to ${title} (${currentUrl})`,
        screenshot
      };
    } catch (err: any) {
      console.error("[BrowserAgent] Open failed:", err);
      return {
        success: false,
        action: "open",
        error: `Failed to open ${url}: ${err.message}`
      };
    }
  }

  /**
   * Searches for a video/topic and starts playback (specifically optimized for YouTube & media)
   */
  public async searchAndPlay(query: string, platform: string = "youtube"): Promise<BrowserActionResult> {
    try {
      const page = await this.ensureBrowser();
      console.log(`[BrowserAgent] Searching & playing "${query}" on ${platform}`);

      if (platform.toLowerCase().includes("youtube") || query.toLowerCase().includes("youtube")) {
        const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        await page.goto(searchUrl, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1500);

        // Accept cookies if dialog exists
        try {
          const cookieBtn = await page.$('button[aria-label*="Accept"], button:has-text("Accept all"), button:has-text("Reject all")');
          if (cookieBtn) await cookieBtn.click();
        } catch (e) {}

        // Click the first video result
        const videoSelector = 'ytd-video-renderer a#video-title, #video-title, a[href*="/watch?v="]';
        await page.waitForSelector(videoSelector, { timeout: 8000 });
        const firstVideo = await page.$(videoSelector);

        if (firstVideo) {
          const videoTitle = (await firstVideo.textContent())?.trim() || query;
          await firstVideo.click();
          await page.waitForTimeout(2000);

          // Verify playback
          const isPlaying = await page.evaluate(() => {
            const video = document.querySelector("video") as HTMLVideoElement | null;
            if (video) {
              if (video.paused) {
                video.play().catch(() => {});
              }
              return !video.paused;
            }
            return false;
          });

          const currentUrl = page.url();
          const screenshot = await this.captureScreenshot();

          return {
            success: true,
            action: "searchAndPlay",
            url: currentUrl,
            title: videoTitle,
            details: `Playing "${videoTitle}" on YouTube. Playback verified: ${isPlaying}`,
            screenshot
          };
        }
      }

      // Fallback: Generic Google Search
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      await page.goto(searchUrl, { waitUntil: "domcontentloaded" });
      const title = await page.title();
      const screenshot = await this.captureScreenshot();

      return {
        success: true,
        action: "searchAndPlay",
        url: page.url(),
        title,
        details: `Searched for "${query}" on Google`,
        screenshot
      };
    } catch (err: any) {
      console.error("[BrowserAgent] Search and play failed:", err);
      return {
        success: false,
        action: "searchAndPlay",
        error: `Could not complete search & play for "${query}": ${err.message}`
      };
    }
  }

  /**
   * Clicks an element by text, selector, or accessible role
   */
  public async click(target: string): Promise<BrowserActionResult> {
    try {
      const page = await this.ensureBrowser();
      console.log(`[BrowserAgent] Clicking target "${target}"`);

      let clicked = false;
      const cleanTarget = target.trim();

      // 1. Try direct selector
      if (cleanTarget.startsWith("#") || cleanTarget.startsWith(".") || cleanTarget.includes(">")) {
        try {
          await page.click(cleanTarget, { timeout: 4000 });
          clicked = true;
        } catch (e) {}
      }

      // 2. Try role or text selector
      if (!clicked) {
        const textSelectors = [
          `button:has-text("${cleanTarget}")`,
          `a:has-text("${cleanTarget}")`,
          `[aria-label*="${cleanTarget}" i]`,
          `text="${cleanTarget}"`,
          `text=/^\\s*${cleanTarget}\\s*$/i`,
          `[placeholder*="${cleanTarget}" i]`
        ];

        for (const sel of textSelectors) {
          try {
            await page.click(sel, { timeout: 2500 });
            clicked = true;
            break;
          } catch (e) {}
        }
      }

      if (!clicked) {
        return {
          success: false,
          action: "click",
          error: `Could not find an element matching "${target}" to click.`
        };
      }

      await page.waitForTimeout(1000);
      const title = await page.title();
      const screenshot = await this.captureScreenshot();

      return {
        success: true,
        action: "click",
        url: page.url(),
        title,
        details: `Successfully clicked on "${target}"`,
        screenshot
      };
    } catch (err: any) {
      return {
        success: false,
        action: "click",
        error: `Error clicking "${target}": ${err.message}`
      };
    }
  }

  /**
   * Types text into an input field
   */
  public async type(target: string, text: string, pressEnter: boolean = true): Promise<BrowserActionResult> {
    try {
      const page = await this.ensureBrowser();
      console.log(`[BrowserAgent] Typing into "${target}": "${text}"`);

      const inputSelectors = [
        target,
        `input[name*="${target}" i]`,
        `input[placeholder*="${target}" i]`,
        `textarea[name*="${target}" i]`,
        `textarea[placeholder*="${target}" i]`,
        `[aria-label*="${target}" i]`,
        'input[type="text"]',
        'input:not([type="hidden"])',
        'textarea'
      ];

      let typed = false;
      for (const sel of inputSelectors) {
        try {
          const el = await page.$(sel);
          if (el && await el.isVisible()) {
            await el.fill(text);
            if (pressEnter) {
              await el.press("Enter");
            }
            typed = true;
            break;
          }
        } catch (e) {}
      }

      if (!typed) {
        // Fallback: activeElement
        await page.keyboard.type(text);
        if (pressEnter) await page.keyboard.press("Enter");
        typed = true;
      }

      await page.waitForTimeout(1000);
      const screenshot = await this.captureScreenshot();

      return {
        success: true,
        action: "type",
        url: page.url(),
        title: await page.title(),
        details: `Entered text "${text}" into ${target}`,
        screenshot
      };
    } catch (err: any) {
      return {
        success: false,
        action: "type",
        error: `Failed to type text into "${target}": ${err.message}`
      };
    }
  }

  /**
   * Scrolls the page up or down
   */
  public async scroll(direction: "down" | "up" = "down", amount: number = 500): Promise<BrowserActionResult> {
    try {
      const page = await this.ensureBrowser();
      const delta = direction === "down" ? amount : -amount;
      await page.evaluate((d) => window.scrollBy({ top: d, behavior: "smooth" }), delta);
      await page.waitForTimeout(600);

      const screenshot = await this.captureScreenshot();
      return {
        success: true,
        action: "scroll",
        details: `Scrolled ${direction} by ${amount}px`,
        screenshot
      };
    } catch (err: any) {
      return { success: false, action: "scroll", error: err.message };
    }
  }

  /**
   * Extracts visible page structure: title, headings, buttons, links, forms, and main text
   */
  public async extractContent(): Promise<BrowserActionResult> {
    try {
      const page = await this.ensureBrowser();
      const data = await page.evaluate(() => {
        const title = document.title;
        const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
          .map(h => (h as HTMLElement).innerText?.trim())
          .filter(Boolean)
          .slice(0, 10);

        const buttons = Array.from(document.querySelectorAll("button, [role='button'], a.btn"))
          .map(b => (b as HTMLElement).innerText?.trim() || b.getAttribute("aria-label"))
          .filter(Boolean)
          .slice(0, 15);

        const inputs = Array.from(document.querySelectorAll("input, textarea, select"))
          .map(i => i.getAttribute("placeholder") || i.getAttribute("name") || i.getAttribute("aria-label") || i.id)
          .filter(Boolean)
          .slice(0, 10);

        // Get readable text body sample
        const bodyText = (document.body.innerText || "").slice(0, 1200).replace(/\s+/g, " ");

        return { title, headings, buttons, inputs, summary: bodyText };
      });

      const screenshot = await this.captureScreenshot();

      return {
        success: true,
        action: "extractContent",
        url: page.url(),
        title: data.title,
        extractedData: data,
        details: `Page: "${data.title}". Found ${data.headings.length} headings, ${data.buttons.length} buttons, ${data.inputs.length} fields.`,
        screenshot
      };
    } catch (err: any) {
      return { success: false, action: "extractContent", error: err.message };
    }
  }

  /**
   * Captures a base64 JPEG screenshot of the current page for visual grounding
   */
  public async captureScreenshot(): Promise<string | undefined> {
    if (!this.page || this.page.isClosed()) return undefined;
    try {
      const buffer = await this.page.screenshot({ type: "jpeg", quality: 70 });
      return buffer.toString("base64");
    } catch (err) {
      console.warn("[BrowserAgent] Screenshot capture failed:", err);
      return undefined;
    }
  }

  /**
   * Verifies if an expected condition holds on the page
   */
  public async verify(expectation: string): Promise<BrowserActionResult> {
    try {
      const page = await this.ensureBrowser();
      const content = await page.content();
      const title = await page.title();
      const url = page.url();

      const matched = content.toLowerCase().includes(expectation.toLowerCase()) || 
                      title.toLowerCase().includes(expectation.toLowerCase()) ||
                      url.toLowerCase().includes(expectation.toLowerCase());

      const screenshot = await this.captureScreenshot();

      return {
        success: matched,
        action: "verify",
        url,
        title,
        details: matched 
          ? `Verified! Found "${expectation}" on page "${title}".` 
          : `Verification failed: "${expectation}" not found on page "${title}".`,
        screenshot
      };
    } catch (err: any) {
      return { success: false, action: "verify", error: err.message };
    }
  }

  public async close(): Promise<void> {
    try {
      if (this.context) await this.context.close();
      if (this.browser) await this.browser.close();
    } catch (e) {}
    this.page = null;
    this.context = null;
    this.browser = null;
    console.log("[BrowserAgent] Cleaned up browser session.");
  }
}
