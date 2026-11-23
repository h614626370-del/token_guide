(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const config = window.LLAI_HOME_CONFIG || {};
  const themeStyle = getComputedStyle(document.documentElement);
  function currentWaveColor() {
    const color = getComputedStyle(document.documentElement).getPropertyValue("--wave-color").trim() || "#dcc3a8";
    return Number.parseInt(color.slice(1), 16);
  }
  $('meta[name="theme-color"]')?.setAttribute("content", themeStyle.getPropertyValue("--paper").trim());
  const siteUrl = config.siteUrl || "https://llai.pro";
  const apiBaseUrl = config.apiBaseUrl || `${siteUrl}/v1`;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const scriptUrl = new URL(document.currentScript.src);
  const assetUrl = (file) => {
    const url = new URL(file, scriptUrl);
    const preview = scriptUrl.searchParams.get("default");
    if (preview) url.searchParams.set("default", preview);
    return url.href;
  };
  document.documentElement.classList.add("js");

  $$("[data-route]").forEach((link) => {
    const route = link.dataset.route;
    link.href =
      route === "guide"
        ? config.guideUrl || "https://guide.llai.pro"
        : new URL(config.routes?.[route] || `/${route}`, siteUrl).href;
    link.target = "_top";
  });
  if ($("#year")) $("#year").textContent = String(new Date().getFullYear());
  if ($("#base-url")) $("#base-url").textContent = apiBaseUrl;

  const nav = $("#nav-shell");
  const menu = $(".menu-toggle");
  function closeMenu() {
    nav?.classList.remove("menu-open");
    menu?.setAttribute("aria-expanded", "false");
    menu?.setAttribute("aria-label", "打开导航");
    if (menu) menu.querySelector("img").src = assetUrl("icons/menu.svg");
  }
  menu?.addEventListener("click", () => {
    const opened = nav.classList.toggle("menu-open");
    menu.setAttribute("aria-expanded", String(opened));
    menu.setAttribute("aria-label", opened ? "关闭导航" : "打开导航");
    menu.querySelector("img").src = assetUrl(
      `icons/${opened ? "x" : "menu"}.svg`,
    );
  });
  $$(".nav-links a").forEach((link) =>
    link.addEventListener("click", closeMenu),
  );
  document.addEventListener("click", (event) => {
    if (nav && !nav.contains(event.target)) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav?.classList.contains("menu-open")) {
      closeMenu();
      menu.focus();
    }
  });
  matchMedia("(min-width: 761px)").addEventListener("change", closeMenu);
  const backTop = $(".back-top");
  function onScroll() {
    nav?.classList.toggle("scrolled", scrollY > 80);
    if (backTop) backTop.hidden = scrollY < 650;
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  backTop?.addEventListener("click", () =>
    scrollTo({ top: 0, behavior: motion.matches ? "instant" : "smooth" }),
  );

  // Use the same Three.js / Vanta wave engine as the visual reference.
  let wave;
  let waveVisible = false;
  let waveLibraries;
  let waveScheduled = false;
  let waveUnavailable = false;
  let pageActive = true;
  const wavesElement = $("#waves");
  function canAnimateWaves() {
    return wavesElement && waveVisible && pageActive && !document.hidden && !motion.matches;
  }
  function loadScript(file) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = assetUrl(file);
      script.async = true;
      script.fetchPriority = "low";
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  async function createWaves() {
    if (!canAnimateWaves() || wave || waveUnavailable) return;
    try {
      // Keep 3D parsing and initialization out of the first content paint.
      waveLibraries ||= (async () => {
        if (!window.THREE) await loadScript("vendor/three.r134.min.js");
        if (!window.VANTA?.WAVES) await loadScript("vendor/vanta.waves.0.5.24.min.js");
      })();
      await waveLibraries;
      if (!canAnimateWaves() || wave) return;
      wave = window.VANTA.WAVES({
        el: "#waves",
        THREE: window.THREE,
        mouseControls: false,
        touchControls: false,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: Math.max(innerWidth < 760 ? 1.4 : 1, devicePixelRatio / 1.5),
        scaleMobile: Math.max(1.4, devicePixelRatio / 1.25),
        color: currentWaveColor(),
        shininess: 32,
        waveHeight: innerWidth < 760 ? 13 : 19,
        waveSpeed: 0.8,
        zoom: 0.9,
      });
      if (!wave.renderer || !wave.scene) throw new Error("Wave renderer unavailable");
      wavesElement.dataset.rendered = "true";
    } catch {
      wave?.destroy();
      wave = undefined;
      waveUnavailable = true;
      wavesElement.dataset.rendered = "fallback";
    }
  }
  function syncWaves() {
    if (!canAnimateWaves()) {
      if (wave) {
        cancelAnimationFrame(wave.req);
        wave.req = null;
      }
      return;
    }
    if (wave) {
      if (wave.req === null) {
        wave.prevNow = performance.now();
        wave.animationLoop();
      }
      return;
    }
    if (waveScheduled || waveUnavailable) return;
    waveScheduled = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const start = () => {
        waveScheduled = false;
        createWaves();
      };
      if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 1000 });
      else setTimeout(start, 0);
    }));
  }
  motion.addEventListener("change", () => {
    if (motion.matches && wave) {
      wave.destroy();
      wave = undefined;
      wavesElement.dataset.rendered = "reduced-motion";
    }
    syncWaves();
    finishTyping();
  });
  document.addEventListener("visibilitychange", syncWaves);
  if (wavesElement) {
    new IntersectionObserver(([entry]) => {
      waveVisible = entry.isIntersecting;
      syncWaves();
    }).observe(wavesElement);
    // The transparent content layer must not prevent pointer-driven wave rotation.
    $(".hero").addEventListener(
      "pointermove",
      (event) => {
        if (!wave || !canAnimateWaves()) return;
        const rect = $(".hero").getBoundingClientRect();
        wave.triggerMouseMove(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
      },
      { passive: true },
    );
  }
  addEventListener("pagehide", () => {
    pageActive = false;
    wave?.destroy();
    wave = undefined;
  });
  addEventListener("pageshow", (event) => {
    pageActive = true;
    if (event.persisted) syncWaves();
  });

  const themePicker = $(".theme-picker");
  const themeToggle = $(".theme-toggle");
  const themeOptions = $("#theme-options");
  const themes = [
    // Keep the default first; stored selections remain valid when adding themes.
    { id: "mist-indigo", name: "雾紫靛青", colors: ["#eeeafa", "#6252a3", "#267787"] },
    { id: "coral-teal", name: "珊瑚青绿", colors: ["#eaf4ef", "#c94f43", "#147d70"] },
    { id: "original", name: "暖杏薄荷", colors: ["#dcc3a8", "#c54637", "#147c68"] },
    { id: "apricot-blue", name: "杏粉湖蓝", colors: ["#f4d9cd", "#206b83", "#b74662"] },
    { id: "yellow-forest", name: "明黄森林绿", colors: ["#f1d66a", "#28644f", "#eaf1f8"] },
    { id: "glacier-blue", name: "冰川蓝", colors: ["#e6f2fa", "#2466a3", "#147b79"] },
  ];
  function applyTheme(theme) {
    if (!themes.some(item => item.id === theme)) theme = "mist-indigo";
    document.documentElement.dataset.theme = theme;
    const style = getComputedStyle(document.documentElement);
    $('meta[name="theme-color"]')?.setAttribute("content", style.getPropertyValue("--paper").trim());
    wave?.setOptions({ color: currentWaveColor() });
    $$('input[name="home-theme"]').forEach(input => { input.checked = input.value === theme; });
  }
  function closeThemePicker(restoreFocus = false) {
    if (!themeOptions || themeOptions.hidden) return;
    themeOptions.hidden = true;
    themeToggle.setAttribute("aria-expanded", "false");
    if (restoreFocus) themeToggle.focus();
  }
  if (themeOptions) {
    themes.forEach(theme => {
      const label = document.createElement("label");
      label.className = "theme-option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "home-theme";
      input.value = theme.id;
      input.checked = document.documentElement.dataset.theme === theme.id;
      const swatches = document.createElement("span");
      swatches.className = "theme-swatches";
      swatches.setAttribute("aria-hidden", "true");
      theme.colors.forEach(color => {
        const swatch = document.createElement("i");
        swatch.style.backgroundColor = color;
        swatches.append(swatch);
      });
      const name = document.createElement("span");
      name.textContent = theme.name;
      label.append(input, swatches, name);
      themeOptions.append(label);
      input.addEventListener("change", () => {
        applyTheme(theme.id);
        try { localStorage.setItem("llai-home-theme", theme.id); } catch { /* Keep the current page usable without storage. */ }
      });
    });
    themeToggle.addEventListener("click", () => {
      const opened = themeOptions.hidden;
      closeMenu();
      themeOptions.hidden = !opened;
      themeToggle.setAttribute("aria-expanded", String(opened));
      if (opened) themeOptions.querySelector("input:checked")?.focus();
    });
    menu?.addEventListener("click", () => closeThemePicker());
    document.addEventListener("click", event => {
      if (!themePicker.contains(event.target)) closeThemePicker();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeThemePicker(true);
    });
    themePicker.addEventListener("focusout", event => {
      if (!themePicker.contains(event.relatedTarget)) closeThemePicker();
    });
  }

  const row = $(".brand-row");
  if (row) {
    const clone = row.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    $(".marquee-track").append(clone);
  }
  const flowScene = $(".flow-scene");
  function layoutFlow() {
    const hub = $(".flow-hub").getBoundingClientRect();
    [".incoming", ".outgoing"].forEach((selector) => {
      const links = $(selector);
      const bounds = links.getBoundingClientRect();
      const incoming = selector === ".incoming";
      const nodes = $$(
        incoming ? ".clients .flow-node" : ".providers .flow-node",
      );
      [...links.children].forEach((line, index) => {
        const node = nodes[index].getBoundingClientRect();
        const nodeY = node.top + node.height / 2 - bounds.top;
        const hubY = hub.top + hub.height / 2 + (index - 1) * 26 - bounds.top;
        const startY = incoming ? nodeY : hubY;
        const endY = incoming ? hubY : nodeY;
        const dy = endY - startY;
        line.style.top = `${startY}px`;
        line.style.width = `${Math.hypot(bounds.width, dy)}px`;
        line.style.transform = `rotate(${Math.atan2(dy, bounds.width)}rad)`;
      });
    });
  }
  if (flowScene) {
    new ResizeObserver(layoutFlow).observe(flowScene);
    layoutFlow();
  }
  const animatedSections = $$(".marquee, .flow-scene");
  const effectsObserver = new IntersectionObserver(
    entries => entries.forEach(entry => entry.target.classList.toggle("effects-paused", !entry.isIntersecting)),
  );
  animatedSections.forEach(element => {
    element.classList.add("effects-paused");
    effectsObserver.observe(element);
  });
  function syncPageEffects() {
    document.documentElement.classList.toggle("effects-paused", document.hidden);
  }
  document.addEventListener("visibilitychange", syncPageEffects);
  syncPageEffects();

  const revealItems = $$(".reveal, .faq-list > details, .doc-main > section");
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -24px 0px" },
  );
  revealItems.forEach(element => {
    const siblings = [...element.parentElement.children].filter(item => revealItems.includes(item));
    element.style.setProperty("--reveal-delay", `${(siblings.indexOf(element) % 3) * 65}ms`);
    element.classList.add("reveal-ready");
    revealObserver.observe(element);
  });
  document.addEventListener("focusin", event => {
    const target = event.target.closest(".reveal-ready");
    if (target) {
      target.classList.add("visible");
      revealObserver.unobserve(target);
    }
  });

  const snippets = {
    python: `from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ["LLAI_API_KEY"],
    base_url="${apiBaseUrl}",
)

stream = client.chat.completions.create(
    model=os.environ["LLAI_MODEL"],
    messages=[{"role": "user", "content": "你好，来啦！"}],
    stream=True,
)

for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")`,
    curl: `# 在终端中设置 LLAI_API_KEY 和 LLAI_MODEL
# 使用 jq 构造 JSON，避免环境变量中的特殊字符破坏请求
jq -n --arg model "$LLAI_MODEL" '{
  model: $model,
  messages: [{role: "user", content: "你好，来啦！"}],
  stream: true
}' | curl -N "${apiBaseUrl}/chat/completions" \\
  -H "Authorization: Bearer $LLAI_API_KEY" \\
  -H "Content-Type: application/json" \\
  --data-binary @-`,
    javascript: `// Node.js 服务端示例：npm install openai
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.LLAI_API_KEY,
  baseURL: "${apiBaseUrl}",
});

const stream = await client.chat.completions.create({
  model: process.env.LLAI_MODEL,
  messages: [{ role: "user", content: "你好，来啦！" }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
}`,
    go: `package main

import (
  "bytes"; "encoding/json"; "fmt"; "io"; "net/http"; "os"; "time"
)

func main() {
  payload, err := json.Marshal(map[string]any{
    "model": os.Getenv("LLAI_MODEL"),
    "messages": []map[string]string{{"role": "user", "content": "你好，来啦！"}},
    "stream": true,
  })
  if err != nil { panic(err) }
  req, err := http.NewRequest("POST", "${apiBaseUrl}/chat/completions", bytes.NewReader(payload))
  if err != nil { panic(err) }
  req.Header.Set("Authorization", "Bearer "+os.Getenv("LLAI_API_KEY"))
  req.Header.Set("Content-Type", "application/json")
  client := &http.Client{Timeout: 120 * time.Second}
  res, err := client.Do(req)
  if err != nil { panic(err) }
  defer res.Body.Close()
  if res.StatusCode != http.StatusOK { panic(fmt.Sprint("HTTP ", res.StatusCode)) }
  if _, err := io.Copy(os.Stdout, res.Body); err != nil { panic(err) }
}`,
  };
  let currentLanguage = "python";
  let typingFrame;
  let typingStarted = false;
  function highlight(text) {
    const fragment = document.createDocumentFragment();
    const pattern =
      /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|#[^\n]*|\b(?:from|import|for|in|const|await|new|package|func|if|defer|return|true|false|nil)\b|\b\d+\b)/g;
    let offset = 0;
    for (const match of text.matchAll(pattern)) {
      fragment.append(document.createTextNode(text.slice(offset, match.index)));
      const span = document.createElement("span");
      span.className = /^["']/.test(match[0])
        ? "token-string"
        : /^(\/\/|#)/.test(match[0])
          ? "token-comment"
          : /^\d/.test(match[0])
            ? "token-number"
            : "token-keyword";
      span.textContent = match[0];
      fragment.append(span);
      offset = match.index + match[0].length;
    }
    fragment.append(document.createTextNode(text.slice(offset)));
    $("#code-content")?.replaceChildren(fragment);
  }
  function finishTyping() {
    cancelAnimationFrame(typingFrame);
    $(".terminal")?.classList.remove("typing");
    if ($("#code-content")) highlight(snippets[currentLanguage]);
  }
  function typeCode() {
    cancelAnimationFrame(typingFrame);
    if (motion.matches) return finishTyping();
    const text = snippets[currentLanguage];
    const start = performance.now();
    $(".terminal")?.classList.add("typing");
    function tick(now) {
      const count = Math.min(text.length, Math.floor((now - start) * 0.42));
      highlight(text.slice(0, count));
      if (count < text.length) typingFrame = requestAnimationFrame(tick);
      else $(".terminal")?.classList.remove("typing");
    }
    typingFrame = requestAnimationFrame(tick);
  }
  const tabs = $$(".code-tabs button");
  function selectLanguage(tab) {
    currentLanguage = tab.dataset.language;
    tabs.forEach((button) => {
      button.setAttribute("aria-selected", String(button === tab));
      button.tabIndex = button === tab ? 0 : -1;
    });
    $("#code-panel").setAttribute("aria-labelledby", tab.id);
    $("#code-panel").scrollTo(0, 0);
    typeCode();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectLanguage(tab));
    tab.addEventListener("keydown", (event) => {
      let target;
      if (event.key === "ArrowRight") target = tabs[(index + 1) % tabs.length];
      if (event.key === "ArrowLeft")
        target = tabs[(index + tabs.length - 1) % tabs.length];
      if (event.key === "Home") target = tabs[0];
      if (event.key === "End") target = tabs.at(-1);
      if (target) {
        event.preventDefault();
        target.focus();
        selectLanguage(target);
      }
    });
  });
  if ($(".terminal")) {
    const codeObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !typingStarted) {
          typingStarted = true;
          typeCode();
          codeObserver.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    codeObserver.observe($(".terminal"));
  }
  let toastTimer;
  function toast(message) {
    const box = $(".toast");
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      box.hidden = true;
    }, 3000);
  }
  async function copyText(text, button) {
    try {
      if (navigator.clipboard && isSecureContext)
        await navigator.clipboard.writeText(text);
      else {
        const previous = document.activeElement;
        const area = document.createElement("textarea");
        area.value = text;
        area.style.cssText = "position:fixed;left:-9999px;top:0";
        document.body.append(area);
        area.select();
        const copied = document.execCommand("copy");
        area.remove();
        previous?.focus();
        if (!copied) throw new Error("copy failed");
      }
      const icon = button.querySelector("img");
      icon.src = assetUrl("icons/check.svg");
      setTimeout(() => {
        icon.src = assetUrl("icons/copy.svg");
      }, 1800);
      toast("已复制");
    } catch {
      toast("浏览器未允许复制，请选中文本后手动复制。");
    }
  }
  $(".copy-code")?.addEventListener("click", (event) => {
    finishTyping();
    copyText(snippets[currentLanguage], event.currentTarget);
  });
  $(".copy-endpoint")?.addEventListener("click", (event) =>
    copyText(apiBaseUrl, event.currentTarget),
  );

  let expanded = false;
  let filter = "all";
  const cards = $$(".model-card");
  const expandButton = $("#show-models");
  function filterModels() {
    const query = ($("#model-search")?.value || "").trim().toLowerCase();
    let matches = 0;
    cards.forEach((card) => {
      const match =
        (filter === "all" || card.dataset.tags.split(" ").includes(filter)) &&
        (card.dataset.name + card.textContent).toLowerCase().includes(query);
      const show =
        match &&
        (expanded ||
          query ||
          filter !== "all" ||
          !card.classList.contains("extra-model"));
      card.hidden = !show;
      card.classList.toggle(
        "expanded",
        Boolean(expanded || query || filter !== "all"),
      );
      if (show) {
        matches++;
        card.classList.add("visible");
      }
    });
    if ($(".empty-models")) $(".empty-models").hidden = matches > 0;
    if (expandButton) expandButton.hidden = Boolean(query || filter !== "all");
  }
  $$(".filter-tabs button").forEach((button) =>
    button.addEventListener("click", () => {
      filter = button.dataset.filter;
      $$(".filter-tabs button").forEach((item) => {
        item.classList.toggle("active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
      filterModels();
    }),
  );
  $("#model-search")?.addEventListener("input", filterModels);
  expandButton?.addEventListener("click", () => {
    expanded = !expanded;
    expandButton.firstChild.textContent = expanded
      ? "收起部分模型 "
      : "展开全部模型 ";
    expandButton.setAttribute("aria-expanded", String(expanded));
    filterModels();
  });

})();
