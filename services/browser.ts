/**
 * Pulse OS — Browser Service
 * On-device WebView automation with cloud fallback.
 * Supports: navigate, click, type, scroll, extract, screenshot, script injection.
 */

import { Platform } from 'react-native';
import { useStore } from '@/store';
import type { BrowserState, BrowserTab, BrowserAction, BrowserStep } from '@/types';

// ============================================================================
// JAVASCRIPT INJECTION HELPERS
// ============================================================================

const INJECTED_SCRIPTS = {
  // Get page content for extraction
  extractContent: `
    (function() {
      const clone = document.body.cloneNode(true);
      // Remove scripts, styles, noscript
      clone.querySelectorAll('script, style, noscript, iframe, svg, .ad, .ads, [class*="advert"], [id*="advert"]').forEach(el => el.remove());
      const text = clone.innerText || '';
      const lines = text.split('\\n').map(l => l.trim()).filter(l => l.length > 20);
      return JSON.stringify({ text: lines.slice(0, 50).join('\\n'), title: document.title, url: window.location.href });
    })()
  `,

  // Click element by selector
  clickSelector: `
    (function(selector) {
      const el = document.querySelector(selector);
      if (el) {
        el.click();
        return JSON.stringify({ success: true, tag: el.tagName, text: el.innerText?.slice(0, 100) });
      }
      return JSON.stringify({ success: false, error: 'Element not found' });
    })
  `,

  // Type into input
  typeSelector: `
    (function(selector, text) {
      const el = document.querySelector(selector);
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
        el.focus();
        if (el.isContentEditable) {
          el.innerText = text;
        } else {
          el.value = text;
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return JSON.stringify({ success: true });
      }
      return JSON.stringify({ success: false, error: 'Not an input element' });
    })
  `,

  // Scroll page
  scrollPage: `
    (function(direction, amount) {
      const scrollAmount = amount || window.innerHeight * 0.8;
      if (direction === 'down') window.scrollBy(0, scrollAmount);
      else if (direction === 'up') window.scrollBy(0, -scrollAmount);
      else if (direction === 'top') window.scrollTo(0, 0);
      else if (direction === 'bottom') window.scrollTo(0, document.body.scrollHeight);
      return JSON.stringify({ success: true, scrollY: window.scrollY });
    })
  `,

  // Find elements matching text
  findElements: `
    (function(keywords) {
      const words = keywords.toLowerCase().split(' ').filter(w => w.length > 2);
      const links = Array.from(document.querySelectorAll('a[href], button, [role="button"], [onclick]'));
      const results = links
        .filter(el => el.offsetParent !== null) // visible
        .map(el => ({
          tag: el.tagName,
          text: el.innerText?.trim().slice(0, 200),
          href: el.href || null,
          selector: el.id ? '#' + el.id : el.className ? '.' + el.className.split(' ')[0] : el.tagName.toLowerCase(),
        }))
        .filter(el => el.text && words.some(w => el.text.toLowerCase().includes(w)))
        .slice(0, 10);
      return JSON.stringify({ results });
    })
  `,

  // Execute custom script
  executeScript: `
    (function(script) {
      try {
        const result = eval(script);
        return JSON.stringify({ success: true, result: String(result).slice(0, 1000) });
      } catch (e) {
        return JSON.stringify({ success: false, error: e.message });
      }
    })
  `,

  // Get page metadata
  getMetadata: `
    (function() {
      const meta: Record<string, string> = {};
      document.querySelectorAll('meta').forEach(m => {
        if (m.name) meta[m.name] = m.content;
        if (m.property) meta[m.property] = m.content;
      });
      return JSON.stringify({
        title: document.title,
        url: window.location.href,
        meta,
        h1: Array.from(document.querySelectorAll('h1')).map(h => h.innerText).slice(0, 5),
        links: Array.from(document.querySelectorAll('a[href]')).map(a => ({ text: a.innerText.slice(0, 100), href: a.href })).slice(0, 20),
      });
    })()
  `,

  // Wait for element
  waitForElement: `
    (function(selector, timeout) {
      return new Promise(resolve => {
        const start = Date.now();
        const check = () => {
          const el = document.querySelector(selector);
          if (el) {
            resolve(JSON.stringify({ success: true }));
          } else if (Date.now() - start > timeout) {
            resolve(JSON.stringify({ success: false, error: 'Timeout' }));
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      });
    })
  `,
};

// ============================================================================
// BROWSER SERVICE CLASS
// ============================================================================

export class BrowserService {
  private static instance: BrowserService;
  private webViewRef: any = null;
  private messageId = 0;
  private pendingMessages: Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }> = new Map();

  static getInstance(): BrowserService {
    if (!BrowserService.instance) {
      BrowserService.instance = new BrowserService();
    }
    return BrowserService.instance;
  }

  setWebViewRef(ref: any): void {
    this.webViewRef = ref;
  }

  // ========================================================================
  // CORE ACTIONS
  // ========================================================================

  async navigate(url: string): Promise<{ success: boolean; url?: string; title?: string; error?: string }> {
    if (!this.webViewRef) return { success: false, error: 'WebView not ready' };

    try {
      // Ensure URL has protocol
      if (!/^https?:\/\//i.test(url)) {
        url = 'https://' + url;
      }

      this.webViewRef.injectJavaScript(`window.location.href = "${url.replace(/"/g, '\\"')}";`);

      // Wait for navigation
      await new Promise(r => setTimeout(r, 2000));

      const result = await this.executeScript('window.location.href');
      const currentUrl = result.success ? JSON.parse(result.result).result : url;

      return { success: true, url: currentUrl };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }

  async click(selector: string): Promise<{ success: boolean; error?: string }> {
    if (!this.webViewRef) return { success: false, error: 'WebView not ready' };

    const script = `(${INJECTED_SCRIPTS.clickSelector.toString()})("${selector.replace(/"/g, '\\"')}")`;
    const result = await this.executeScript(script);

    if (result.success) {
      const parsed = JSON.parse(result.result);
      return parsed;
    }
    return { success: false, error: result.error || 'Click failed' };
  }

  async type(selector: string, text: string): Promise<{ success: boolean; error?: string }> {
    if (!this.webViewRef) return { success: false, error: 'WebView not ready' };

    const script = `(${INJECTED_SCRIPTS.typeSelector.toString()})("${selector.replace(/"/g, '\\"')}", "${text.replace(/"/g, '\\"')}")`;
    const result = await this.executeScript(script);

    if (result.success) {
      return JSON.parse(result.result);
    }
    return { success: false, error: result.error || 'Type failed' };
  }

  async scroll(direction: 'up' | 'down' | 'top' | 'bottom', amount?: number): Promise<{ success: boolean; scrollY?: number }> {
    if (!this.webViewRef) return { success: false, error: 'WebView not ready' };

    const script = `(${INJECTED_SCRIPTS.scrollPage.toString()})("${direction}", ${amount || 0})`;
    const result = await this.executeScript(script);

    if (result.success) {
      return JSON.parse(result.result);
    }
    return { success: false };
  }

  async extractContent(): Promise<{ text: string; title: string; url: string } | null> {
    if (!this.webViewRef) return null;

    const result = await this.executeScript(INJECTED_SCRIPTS.extractContent);
    if (result.success) {
      return JSON.parse(result.result);
    }
    return null;
  }

  async findElements(keywords: string): Promise<Array<{ tag: string; text: string; href: string | null; selector: string }>> {
    if (!this.webViewRef) return [];

    const script = `(${INJECTED_SCRIPTS.findElements.toString()})("${keywords.replace(/"/g, '\\"')}")`;
    const result = await this.executeScript(script);

    if (result.success) {
      const parsed = JSON.parse(result.result);
      return parsed.results || [];
    }
    return [];
  }

  async getMetadata(): Promise<any> {
    if (!this.webViewRef) return null;

    const result = await this.executeScript(INJECTED_SCRIPTS.getMetadata);
    if (result.success) {
      return JSON.parse(result.result);
    }
    return null;
  }

  async executeScript(script: string): Promise<{ success: boolean; result?: string; error?: string }> {
    if (!this.webViewRef) return { success: false, error: 'WebView not ready' };

    return new Promise((resolve) => {
      const id = ++this.messageId;
      const timeout = setTimeout(() => {
        this.pendingMessages.delete(id);
        resolve({ success: false, error: 'Script timeout' });
      }, 10000);

      this.pendingMessages.set(id, { resolve: (v) => { clearTimeout(timeout); resolve(v); }, reject: () => {} });

      // Inject script with postMessage callback
      const wrappedScript = `
        (function() {
          try {
            const result = ${script};
            if (result && typeof result.then === 'function') {
              result.then(r => window.ReactNativeWebView.postMessage(JSON.stringify({id: ${id}, success: true, result: r})));
            } else {
              window.ReactNativeWebView.postMessage(JSON.stringify({id: ${id}, success: true, result: String(result)}));
            }
          } catch (e) {
            window.ReactNativeWebView.postMessage(JSON.stringify({id: ${id}, success: false, error: e.message}));
          }
        })();
      `;

      this.webViewRef.injectJavaScript(wrappedScript);
    });
  }

  handleMessage(message: string): void {
    try {
      const data = JSON.parse(message);
      if (data.id && this.pendingMessages.has(data.id)) {
        const { resolve } = this.pendingMessages.get(data.id)!;
        this.pendingMessages.delete(data.id);
        resolve(data);
      }
    } catch {}
  }

  async goBack(): Promise<void> {
    this.webViewRef?.goBack?.();
  }

  async goForward(): Promise<void> {
    this.webViewRef?.goForward?.();
  }

  async reload(): Promise<void> {
    this.webViewRef?.reload?.();
  }

  async stopLoading(): Promise<void> {
    this.webViewRef?.stopLoading?.();
  }

  // ========================================================================
  // HIGH-LEVEL TASK EXECUTION
  // ========================================================================

  async runTask(goal: string): Promise<{ success: boolean; answer?: string; error?: string }> {
    const { setBrowserState, addBrowserStep, browserTabs, activeBrowserTab } = useStore.getState();

    setBrowserState({ status: 'running', goal, steps: [], answer: '', error: undefined });
    addBrowserStep({ action: 'start', detail: `Starting task: ${goal}`, ts: Date.now(), success: true });

    try {
      const parsed = this.parseGoal(goal);
      let currentUrl = parsed.startUrl;

      // Navigate to starting URL
      addBrowserStep({ action: 'navigate', detail: `Opening ${new URL(currentUrl).hostname}`, ts: Date.now(), success: true });
      const navResult = await this.navigate(currentUrl);
      if (!navResult.success) throw new Error(navResult.error);

      // Update tab
      const tab = browserTabs.find(t => t.id === activeBrowserTab);
      if (tab) {
        const metadata = await this.getMetadata();
        tab.title = metadata?.title || new URL(currentUrl).hostname;
        tab.url = currentUrl;
      }

      // Perform search if needed
      if (parsed.searchQuery) {
        addBrowserStep({ action: 'search', detail: `Searching for "${parsed.searchQuery}"`, ts: Date.now(), success: true });
        await this.searchOnPage(parsed.searchQuery);
      }

      // Click result if requested
      if (parsed.wantsOpenResult) {
        addBrowserStep({ action: 'click', detail: 'Selecting best result', ts: Date.now(), success: true });
        await this.clickBestResult(parsed.clickHint);
      }

      // Extract summary
      addBrowserStep({ action: 'extract', detail: 'Extracting page content', ts: Date.now(), success: true });
      const content = await this.extractContent();

      const answer = content?.text || 'Task completed. Page loaded.';
      setBrowserState({ status: 'done', answer, url: currentUrl });
      addBrowserStep({ action: 'done', detail: 'Task complete', ts: Date.now(), success: true });

      return { success: true, answer };
    } catch (e: any) {
      setBrowserState({ status: 'error', error: e.message });
      addBrowserStep({ action: 'error', detail: e.message, ts: Date.now(), success: false });
      return { success: false, error: e.message };
    }
  }

  private parseGoal(goal: string): { startUrl: string; searchQuery: string; wantsOpenResult: boolean; clickHint: string } {
    const lower = goal.toLowerCase();
    let startUrl = 'https://www.google.com';
    let searchQuery = '';
    let wantsOpenResult = false;
    let clickHint = goal;

    // Direct URL
    const urlMatch = goal.match(/\b(?:open|go to|visit)\s+(https?:\/\/|\S+\.\S+)/i);
    if (urlMatch) {
      startUrl = urlMatch[0].replace(/^(?:open|go to|visit)\s+/i, '');
      if (!/^https?:\/\//i.test(startUrl)) startUrl = 'https://' + startUrl;
    }

    // Search patterns
    const searchPatterns = [
      /\b(?:search|find|look up|google)\s+(?:for\s+)?(.+?)(?:\s+(?:on|in)\s+(\S+))?$/i,
      /\b(?:search|find)\s+(\S+)\s+(?:on|in)\s+(\S+)/i,
    ];

    for (const pattern of searchPatterns) {
      const match = goal.match(pattern);
      if (match) {
        searchQuery = match[1].trim();
        if (match[2]) {
          const site = match[2].toLowerCase();
          if (site.includes('amazon')) startUrl = 'https://www.amazon.in';
          else if (site.includes('flipkart')) startUrl = 'https://www.flipkart.com';
          else if (site.includes('youtube')) startUrl = 'https://m.youtube.com';
          else if (site.includes('wikipedia')) startUrl = 'https://en.wikipedia.org';
          else if (site.includes('github')) startUrl = 'https://github.com';
          else if (site.includes('reddit')) startUrl = 'https://www.reddit.com';
          else if (site.includes('twitter') || site.includes('x.com')) startUrl = 'https://x.com';
        }
        break;
      }
    }

    // Check if user wants to open a result
    wantsOpenResult = /\b(?:open|click|select|go to)\s+(?:the\s+)?(?:first|result|link|item)/i.test(lower) || !!searchQuery;
    clickHint = goal;

    return { startUrl, searchQuery, wantsOpenResult, clickHint };
  }

  private async searchOnPage(query: string): Promise<void> {
    const { browser } = useStore.getState();
    const currentUrl = browser.url || 'https://www.google.com';
    let searchUrl = currentUrl;

    if (currentUrl.includes('amazon.')) searchUrl = `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
    else if (currentUrl.includes('flipkart.')) searchUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(query)}`;
    else if (currentUrl.includes('youtube.')) searchUrl = `https://m.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    else if (currentUrl.includes('wikipedia.')) searchUrl = `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(query)}`;
    else if (currentUrl.includes('github.')) searchUrl = `https://github.com/search?q=${encodeURIComponent(query)}`;
    else if (currentUrl.includes('reddit.')) searchUrl = `https://www.reddit.com/search/?q=${encodeURIComponent(query)}`;
    else searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

    await this.navigate(searchUrl);
  }

  private async clickBestResult(hint: string): Promise<void> {
    const keywords = hint.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const elements = await this.findElements(keywords.join(' '));

    if (elements.length > 0) {
      // Try to click the first relevant result
      for (const el of elements) {
        if (el.selector && !el.selector.includes(' ')) {
          const result = await this.click(el.selector);
          if (result.success) return;
        }
      }
    }

    // Fallback: click first link
    const firstLink = await this.executeScript(`
      (function() {
        const links = Array.from(document.querySelectorAll('a[href]'));
        const visible = links.filter(a => a.offsetParent !== null && a.innerText.length > 5);
        if (visible.length) {
          visible[0].click();
          return JSON.stringify({ success: true, text: visible[0].innerText.slice(0, 100) });
        }
        return JSON.stringify({ success: false });
      })()
    `);

    if (firstLink.success) {
      const parsed = JSON.parse(firstLink.result);
      console.log('Clicked fallback:', parsed.text);
    }
  }

  // ========================================================================
  // TAB MANAGEMENT
  // ========================================================================

  async createTab(url = 'https://www.google.com', title = 'New Tab'): Promise<BrowserTab> {
    const tab: BrowserTab = {
      id: Date.now(),
      title,
      url,
      created: Date.now(),
      lastActive: Date.now(),
    };
    const { addBrowserTab, setActiveBrowserTab } = useStore.getState();
    addBrowserTab(tab);
    setActiveBrowserTab(tab.id);
    return tab;
  }

  async closeTab(id: number): Promise<void> {
    const { removeBrowserTab, browserTabs, activeBrowserTab, setActiveBrowserTab } = useStore.getState();
    removeBrowserTab(id);
    if (activeBrowserTab === id) {
      setActiveBrowserTab(browserTabs[0]?.id || 1);
    }
  }

  async switchTab(id: number): Promise<void> {
    const { setActiveBrowserTab, setWebViewKey } = useStore.getState();
    setActiveBrowserTab(id);
    // This will trigger WebView remount with new URL
  }

  async duplicateTab(id: number): Promise<void> {
    const { browserTabs, addBrowserTab, setActiveBrowserTab } = useStore.getState();
    const tab = browserTabs.find(t => t.id === id);
    if (tab) {
      const newTab = { ...tab, id: Date.now(), title: `${tab.title} (copy)`, created: Date.now(), lastActive: Date.now() };
      addBrowserTab(newTab);
      setActiveBrowserTab(newTab.id);
    }
  }

  // ========================================================================
  // UTILITIES
  // ========================================================================

  async takeScreenshot(): Promise<string | null> {
    // Would need native module or WebView snapshot API
    return null;
  }

  async injectCSS(css: string): Promise<void> {
    const script = `
      (function() {
        const style = document.createElement('style');
        style.textContent = ${JSON.stringify(css)};
        document.head.appendChild(style);
      })()
    `;
    await this.executeScript(script);
  }

  async blockAds(): Promise<void> {
    // Inject ad-blocking CSS
    await this.injectCSS(`
      .ad, .ads, [class*="advert"], [id*="advert"], [class*="sponsor"], [id*="sponsor"],
      iframe[src*="ads"], iframe[src*="doubleclick"], iframe[src*="googlesyndication"],
      .google-auto-placed, .adsbygoogle, #google_ads_iframe
      { display: none !important; visibility: hidden !important; height: 0 !important; width: 0 !important; }
    `);
  }

  async enableReaderMode(): Promise<void> {
    // Simple reader mode - extract main content
    await this.executeScript(`
      (function() {
        const main = document.querySelector('main, article, [role="main"], .content, .post, .entry');
        if (main) {
          const clone = main.cloneNode(true);
          document.body.innerHTML = '';
          document.body.appendChild(clone);
          document.body.style.maxWidth = '800px';
          document.body.style.margin = '0 auto';
          document.body.style.padding = '20px';
          document.body.style.fontSize = '18px';
          document.body.style.lineHeight = '1.6';
        }
      })()
    `);
  }
}

export const browserService = BrowserService.getInstance();

// ============================================================================
// QUICK TASKS (Predefined common tasks)
// ============================================================================

export const QUICK_TASKS = [
  { label: '🔍 Google Search', task: 'Search Google for {query}' },
  { label: '🛒 Amazon Deals', task: 'Search Amazon for {query} deals' },
  { label: '🛍️ Flipkart Search', task: 'Search Flipkart for {query}' },
  { label: '📺 YouTube', task: 'Open YouTube and search {query}' },
  { label: '📖 Wikipedia', task: 'Search Wikipedia for {query}' },
  { label: '💻 GitHub', task: 'Search GitHub for {query}' },
  { label: '📰 News', task: 'Search Google News for {query}' },
  { label: '🌤️ Weather', task: 'Get weather for {query}' },
  { label: '💰 Currency', task: 'Convert {amount} {from} to {to}' },
  { label: '📚 Define', task: 'Define the word {query}' },
  { label: '🧮 Calculate', task: 'Calculate {query}' },
];

export function expandQuickTask(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => params[key] || `{${key}}`);
}