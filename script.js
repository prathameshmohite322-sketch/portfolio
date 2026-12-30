const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, reducedMotion ? 0 : ms));

/* ---------- Experience, counted from August 2024 ---------- */
function experienceText(now) {
  // Count Aug 2024 as month 1 and include the current month.
  const total = (now.getFullYear() - 2024) * 12 + now.getMonth() - 6;
  const plural = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  const months = total % 12;
  return plural(Math.floor(total / 12), "year") + (months ? ` ${plural(months, "month")}` : "");
}
$("experience").textContent = experienceText(new Date());
$("year").textContent = new Date().getFullYear();

/* ---------- Self-testing page ---------- */
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function luminance(color) {
  const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const tests = [
  ["title names the engineer", () =>
    assert(document.title.includes("Prathamesh Mohite"), "Name missing from page title")],
  ["page has exactly one main heading", () => {
    const count = document.querySelectorAll("h1").length;
    assert(count === 1, `Expected 1 h1, received ${count}`);
  }],
  ["every menu link has a destination", () => {
    const broken = [...document.querySelectorAll("nav a")]
      .filter((a) => !document.querySelector(a.getAttribute("href")));
    assert(!broken.length, `Broken link: ${broken.map((a) => a.textContent).join(", ")}`);
  }],
  ["every button has a name", () =>
    assert([...document.querySelectorAll("button")]
      .every((b) => (b.getAttribute("aria-label") || b.textContent).trim()), "Found an unnamed button")],
  ["body text is readable (4.5:1 contrast)", () => {
    const style = getComputedStyle(document.body);
    const [hi, lo] = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    assert(ratio >= 4.5, `Expected at least 4.5, received ${ratio.toFixed(2)}`);
  }],
  ["layout fits this screen", () => {
    const { scrollWidth, clientWidth } = document.documentElement;
    assert(scrollWidth <= clientWidth, `Page overflows by ${scrollWidth - clientWidth}px`);
  }],
  ["recruiter can send an email", () => {
    const href = $("email").getAttribute("href");
    assert(/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(href), `Expected a mailto link, received "${href}"`);
  }],
  ["recruiter can call the engineer", () => {
    const href = $("phone")?.getAttribute("href") || "";
    assert(/^tel:\+\d{10,15}$/.test(href), `Expected a tel link, received "${href}"`);
  }],
  ["LinkedIn profile is linked", () => {
    const href = $("linkedin")?.getAttribute("href") || "";
    assert(href === "https://www.linkedin.com/in/prathamesh-mohite-1a9749242", `Expected the LinkedIn profile, received "${href}"`);
  }],
  ["resume PDF is downloadable", () => {
    const link = $("resume");
    assert(link && link.getAttribute("href")?.endsWith(".pdf") && link.hasAttribute("download"), "Resume download link missing");
  }],
  ["test report has four suites", () =>
    assert(document.querySelectorAll("[data-suite]").length === 4, "Expected 4 suites in the test report")],
  ["skills coverage matrix is populated", () =>
    assert(document.querySelectorAll(".skill-card").length >= 6, "Skills matrix has too few cards")],
];

const stages = [...document.querySelectorAll("[data-stage]")];
function setPipeline(mode, failed = false) {
  stages.forEach((stage, i) => {
    stage.classList.remove("is-active", "is-pass", "is-fail");
    if (mode === "pass") stage.classList.add("is-pass");
    if (mode === "running" && i === 0) stage.classList.add("is-active");
    if (mode === "fail") stage.classList.add(i === stages.length - 1 ? "is-fail" : "is-pass");
  });
  $("pipeline-status").textContent =
    mode === "pass" ? "passed — ready to ship" :
    mode === "fail" ? "failed at report stage — defect found" :
    mode === "running" ? "running…" : "idle — press “Run tests”";
}

function renderIdle() {
  $("results").replaceChildren(...tests.map(([name]) => {
    const row = document.createElement("li");
    const state = document.createElement("b");
    const label = document.createElement("span");
    state.textContent = "wait";
    label.textContent = name;
    row.append(state, label);
    return row;
  }));
  $("progress").style.width = "0";
  $("progress").className = "";
}

async function runTests() {
  const started = performance.now();
  $("run").disabled = $("sabotage").disabled = true;
  renderIdle();
  $("summary").textContent = "Running";
  setPipeline("running");
  let failed = 0;
  for (const [i, [, test]] of tests.entries()) {
    await sleep(150);
    stages.forEach((stage, s) => stage.classList.toggle("is-active", s === Math.floor((i / tests.length) * stages.length)));
    const row = $("results").children[i];
    try {
      test();
      row.className = "pass";
      row.firstChild.textContent = "pass";
    } catch (error) {
      failed++;
      row.className = "fail";
      row.firstChild.textContent = "fail";
      const detail = document.createElement("small");
      detail.textContent = error.message;
      row.append(detail);
      $("progress").className = "failed";
    }
    $("progress").style.width = `${((i + 1) / tests.length) * 100}%`;
  }
  $("duration").textContent = `${((performance.now() - started) / 1000).toFixed(2)}s`;
  $("summary").textContent = failed
    ? `${failed} failed, ${tests.length - failed} passed`
    : `${tests.length} passed`;
  setPipeline(failed ? "fail" : "pass", failed > 0);
  $("run").disabled = $("sabotage").disabled = false;
}

const goodEmail = $("email").getAttribute("href");
$("run").addEventListener("click", runTests);
$("sabotage").addEventListener("click", () => {
  const planted = $("sabotage").getAttribute("aria-pressed") !== "true";
  $("email").setAttribute("href", planted ? "#undefined" : goodEmail);
  $("sabotage").setAttribute("aria-pressed", String(planted));
  $("sabotage").textContent = planted ? "Fix the bug" : "Plant a bug";
  runTests();
});
renderIdle();

/* ---------- Interactive test-report suites ---------- */
const suites = {
  web: {
    title: "Web Checkout",
    desc: "Playwright end-to-end: one mouse, one coupon, one expected total.",
    defectTitle: "Coupon stacks on every click",
    defectDetail: "Expected: SAVE10 applies once → ₹450. Actual: discount reapplies → ₹405.",
    steps: ["goto checkout page", "add 1 × wireless mouse", "apply coupon SAVE10", "assert total is ₹450"],
    healthy: [
      { label: "Item count is 1", ok: true },
      { label: "Coupon applied exactly once", ok: true },
      { label: "Total equals ₹450", ok: true },
    ],
    faulty: [
      { label: "Item count is 1", ok: true },
      { label: "Coupon applied exactly once — received 2 applications", ok: false },
      { label: "Total equals ₹450 — received ₹405", ok: false },
    ],
    stage: (fault) => fault
      ? `<div class="browser-bar">https://shop.example/checkout</div><pre>item        Wireless mouse ×1
coupon      SAVE10 applied <span class="tok-e">twice</span>
total       <span class="tok-e">₹405</span>  <span class="tok-e">// expected ₹450</span></pre>`
      : `<div class="browser-bar">https://shop.example/checkout</div><pre>item        Wireless mouse ×1
coupon      SAVE10 applied <span class="tok-s">once</span>
total       <span class="tok-s">₹450</span></pre>`,
  },
  api: {
    title: "REST API",
    desc: "Rest Assured contract check: status, payload types and required fields.",
    defectTitle: "User payload breaks the contract",
    defectDetail: "Expected: id is a number (42), role present. Actual: id is a string, role missing.",
    steps: ["send GET /v1/users/42", "assert status 200", "validate id is a number", "validate email and role exist"],
    healthy: [
      { label: "Status code is 200", ok: true },
      { label: "id is the number 42", ok: true },
      { label: "email and role are present", ok: true },
    ],
    faulty: [
      { label: "Status code is 200", ok: true },
      { label: "id is the number 42 — received string \"42\"", ok: false },
      { label: "role is present — field missing from payload", ok: false },
    ],
    stage: (fault) => fault
      ? `<pre><span class="tok-k">GET</span> /v1/users/42    Accept: application/json

<span class="tok-s">200 OK</span>    Content-Type: application/json
{
  "id": <span class="tok-e">"42"</span>,
  "email": "ada@example.com"
  <span class="tok-e">// role: missing</span>
}</pre>`
      : `<pre><span class="tok-k">GET</span> /v1/users/42    Accept: application/json

<span class="tok-s">200 OK</span>    Content-Type: application/json
{
  "id": <span class="tok-n">42</span>,
  "email": "ada@example.com",
  "role": "tester"
}</pre>`,
  },
  sql: {
    title: "SQL Validation",
    desc: "Backend check: the paid-orders aggregate must match the payments ledger.",
    defectTitle: "Join duplicates inflate revenue",
    defectDetail: "Expected: 128 paid orders, ₹482,300. Actual: duplicate join rows double both numbers.",
    steps: ["connect to orders database", "run aggregation query", "assert paid order count", "assert revenue matches payments"],
    healthy: [
      { label: "Paid orders = 128", ok: true },
      { label: "Revenue = ₹482,300", ok: true },
      { label: "No NULL order ids", ok: true },
    ],
    faulty: [
      { label: "Paid orders = 128 — received 256", ok: false },
      { label: "Revenue = ₹482,300 — received ₹964,600", ok: false },
      { label: "No NULL order ids", ok: true },
    ],
    stage: (fault) => fault
      ? `<pre><span class="tok-k">SELECT</span> COUNT(*), SUM(amount) <span class="tok-k">FROM</span> orders
<span class="tok-k">JOIN</span> payments <span class="tok-k">ON</span> payments.order_id = orders.id
<span class="tok-k">WHERE</span> orders.status = <span class="tok-s">'paid'</span>;</pre>
<table class="sql-table"><tr><th>paid_orders</th><th>revenue_inr</th></tr>
<tr><td><span class="tok-e">256</span></td><td><span class="tok-e">964600</span></td></tr></table>`
      : `<pre><span class="tok-k">SELECT</span> COUNT(*), SUM(amount) <span class="tok-k">FROM</span> orders
<span class="tok-k">JOIN</span> payments <span class="tok-k">ON</span> payments.order_id = orders.id
<span class="tok-k">WHERE</span> orders.status = <span class="tok-s">'paid'</span>;</pre>
<table class="sql-table"><tr><th>paid_orders</th><th>revenue_inr</th></tr>
<tr><td>128</td><td>482300</td></tr></table>`,
  },
  mobile: {
    title: "Mobile Login",
    desc: "Appium flow on a real-device-style check: valid input must unlock login.",
    defectTitle: "Login button never enables",
    defectDetail: "Expected: valid credentials enable Log in and open Home. Actual: button stays disabled.",
    steps: ["launch app", "enter valid credentials", "tap Log in", "assert home screen appears"],
    healthy: [
      { label: "Credentials accepted by both fields", ok: true },
      { label: "Log in button enabled", ok: true },
      { label: "Home screen appears after tap", ok: true },
    ],
    faulty: [
      { label: "Credentials accepted by both fields", ok: true },
      { label: "Log in button enabled — still disabled after valid input", ok: false },
      { label: "Home screen appears after tap — stuck on login", ok: false },
    ],
    stage: (fault) => fault
      ? `<div class="phone"><div class="phone-notch"></div>
<div class="phone-field">ada@example.com</div>
<div class="phone-field">••••••••••</div>
<div class="phone-btn disabled">Log in — disabled</div>
<div class="phone-field">STATUS: <span class="tok-e">stuck on login screen</span></div></div>`
      : `<div class="phone"><div class="phone-notch"></div>
<div class="phone-field">ada@example.com</div>
<div class="phone-field">••••••••••</div>
<div class="phone-btn">Log in</div>
<div class="phone-field">STATUS: <span class="tok-s">home screen</span></div></div>`,
  },
};

const suiteFlags = Object.fromEntries(
  Object.keys(suites).map((key) => [key, { fault: false, failed: false, passed: false, logged: false, running: false }]),
);
let currentSuite = "web";

function suiteStatusText(flags) {
  if (flags.running) return ["running", "running"];
  if (flags.failed) return ["failed", "fail"];
  if (flags.passed) return ["passed", "pass"];
  if (flags.logged) return ["defect logged", "logged"];
  if (flags.fault) return ["fault armed", "fail"];
  return ["idle", ""];
}

function renderSuiteSteps(mode = "idle", fault = false) {
  $("suite-steps").replaceChildren(...suites[currentSuite].steps.map((step, i) => {
    const li = document.createElement("li");
    const state = document.createElement("b");
    const label = document.createElement("span");
    state.textContent = mode === "idle" ? "wait" : i === suites[currentSuite].steps.length - 1 && fault ? "fail" : "pass";
    if (mode === "idle") li.className = "";
    else li.className = state.textContent;
    label.textContent = step;
    li.append(state, label);
    return li;
  }));
}

function syncSuiteChrome() {
  const flags = suiteFlags[currentSuite];
  const [label, kind] = suiteStatusText(flags);
  const status = $("suite-status");
  status.textContent = label;
  status.className = `suite-status ${kind}`.trim();
  const treeState = $(`status-${currentSuite}`);
  treeState.textContent = label;
  treeState.className = `suite-state ${kind}`.trim();
  $("suite-fault").textContent = flags.fault ? "Fix fault" : "Inject fault";
  $("suite-fault").setAttribute("aria-pressed", String(flags.fault));
  $("suite-log").hidden = !(flags.failed && !flags.logged);
}

function renderSuite() {
  const suite = suites[currentSuite];
  const flags = suiteFlags[currentSuite];
  document.querySelectorAll(".suite-btn").forEach((btn) => {
    const active = btn.dataset.suite === currentSuite;
    btn.classList.toggle("is-current", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  $("suite-title").textContent = suite.title;
  $("suite-desc").textContent = suite.desc;
  $("suite-stage").innerHTML = suite.stage(flags.fault);
  renderSuiteSteps();
  $("suite-assertions").replaceChildren();
  $("suite-message").textContent = flags.fault
    ? "Fault injected. Run the suite to expose it."
    : "Press “Run suite” to execute.";
  syncSuiteChrome();
}

async function runSuite() {
  const flags = suiteFlags[currentSuite];
  if (flags.running) return;
  flags.running = true;
  flags.passed = false;
  $("suite-run").disabled = $("suite-fault").disabled = true;
  $("suite-stage").innerHTML = suites[currentSuite].stage(flags.fault);
  $("suite-assertions").replaceChildren();
  $("suite-message").textContent = "Executing…";
  syncSuiteChrome();

  const steps = suites[currentSuite].steps;
  renderSuiteSteps("idle");
  const rows = $("suite-steps").children;
  for (const [i] of steps.entries()) {
    rows[i].className = "running";
    rows[i].firstChild.textContent = "run";
    await sleep(260);
    const failedStep = flags.fault && i === steps.length - 1;
    rows[i].className = failedStep ? "fail" : "pass";
    rows[i].firstChild.textContent = failedStep ? "fail" : "pass";
  }

  const assertions = flags.fault ? suites[currentSuite].faulty : suites[currentSuite].healthy;
  $("suite-assertions").replaceChildren(...assertions.map((item) => {
    const li = document.createElement("li");
    li.className = item.ok ? "pass" : "fail";
    li.textContent = `${item.ok ? "✓ PASS" : "✕ FAIL"} — ${item.label}`;
    return li;
  }));

  flags.running = false;
  flags.failed = flags.fault;
  flags.passed = !flags.fault;
  $("suite-run").disabled = $("suite-fault").disabled = false;
  $("suite-message").textContent = flags.fault
    ? "Suite failed — that red assertion is your defect. Log it, then fix the fault and rerun."
    : "Suite passed — every assertion is green.";
  syncSuiteChrome();
}

function logDefect() {
  const flags = suiteFlags[currentSuite];
  if (!flags.failed || flags.logged) return;
  flags.logged = true;
  flags.failed = false;
  $("empty-log")?.remove();
  const item = document.createElement("li");
  const title = document.createElement("b");
  const detail = document.createElement("span");
  title.textContent = `${suites[currentSuite].title} — ${suites[currentSuite].defectTitle}`;
  detail.textContent = suites[currentSuite].defectDetail;
  item.append(title, detail);
  $("defect-log").append(item);
  const logged = Object.values(suiteFlags).filter((f) => f.logged).length;
  $("defect-score").textContent = `${logged} defect${logged === 1 ? "" : "s"} logged`;
  if (logged === Object.keys(suites).length) {
    $("defect-badge").textContent = "🏆 Full coverage — Web, API, SQL and Mobile defects all logged. You test like Prathamesh.";
    $("suite-message").textContent = "All four defects logged. Full coverage achieved.";
    showToast("🏆 QA CERTIFIED — All 4 test-report defects logged!");
  } else {
    $("suite-message").textContent = "Defect logged. Now fix the fault and rerun to green.";
  }
  syncSuiteChrome();
}

document.querySelectorAll(".suite-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentSuite = btn.dataset.suite;
    renderSuite();
  });
});
$("suite-run").addEventListener("click", runSuite);
$("suite-fault").addEventListener("click", () => {
  const flags = suiteFlags[currentSuite];
  if (flags.running) return;
  flags.fault = !flags.fault;
  flags.failed = false;
  flags.passed = false;
  renderSuite();
});
$("suite-log").addEventListener("click", logDefect);
renderSuite();

/* ---------- Deliberately buggy checkout (arcade) ---------- */
const PRICE = 500;
const STOCK = 5;
const bugs = {
  negative: ["Quantity can go below zero", "Expected: stops at 0. Actual: the shop owes you money."],
  stock: ["Can order more than the stock", "Expected: stops at 5. Actual: sells items that don't exist."],
  coupon: ["Coupon can be used repeatedly", "Expected: one per order. Actual: the discount stacks every time."],
};
const hints = {
  negative: "What happens if you keep removing items?",
  stock: "Read the stock message, then ignore it.",
  coupon: "A coupon that worked once might work again.",
};
const found = new Set();
let qty = 1;
let coupons = 0;

function report(id) {
  if (found.has(id)) return;
  found.add(id);
  const item = document.createElement("li");
  const title = document.createElement("b");
  const detail = document.createElement("span");
  [title.textContent, detail.textContent] = bugs[id];
  item.append(title, detail);
  $("bugs").append(item);
  const done = found.size === Object.keys(bugs).length;
  $("found").textContent = done ? "3 of 3 found. You think like a tester." : `${found.size} of 3 found`;
  if (done) showToast("🏆 BUG HUNTER — All 3 checkout bugs found!");
  $("bug-progress").style.width = `${(found.size / Object.keys(bugs).length) * 100}%`;
  $("hint-text").textContent = "";
  $("hint").hidden = done;
}

function renderCart() {
  $("qty").textContent = qty;
  const total = Math.round(qty * PRICE * 0.9 ** coupons);
  $("total").textContent = `${total < 0 ? "−" : ""}₹${Math.abs(total).toLocaleString("en-IN")}`;
  if (qty < 0) report("negative");
  if (qty > STOCK) report("stock");
  if (coupons > 1) report("coupon");
}

$("minus").addEventListener("click", () => { qty--; renderCart(); });
$("plus").addEventListener("click", () => { qty++; renderCart(); });
$("coupon-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = $("coupon").value.trim().toUpperCase() === "SAVE10";
  if (valid) coupons++;
  $("coupon-msg").textContent = valid ? "10% off applied." : "That code isn't valid. Try SAVE10.";
  renderCart();
});
$("reset").addEventListener("click", () => {
  qty = 1;
  coupons = 0;
  $("coupon-msg").textContent = "";
  renderCart();
});
$("hint").addEventListener("click", () => {
  const next = Object.keys(bugs).find((id) => !found.has(id));
  if (next) $("hint-text").textContent = hints[next];
});

/* ---------- Skills coverage filter ---------- */
document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((other) => {
      const active = other === btn;
      other.classList.toggle("is-active", active);
      other.setAttribute("aria-pressed", String(active));
    });
    const filter = btn.dataset.filter;
    document.querySelectorAll(".skill-card").forEach((card) => {
      card.hidden = !(filter === "all" || card.dataset.groups.split(" ").includes(filter));
    });
  });
});

/* ---------- Contact ---------- */
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(goodEmail.replace("mailto:", ""));
    $("copied").textContent = "Email copied";
    showToast("✓ Email copied to clipboard");
  } catch {
    $("copied").textContent = "Couldn't copy. Select the address above instead.";
  }
});

/* ---------- Toast helper ---------- */
let toastTimer;
function showToast(text) {
  const el = $("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

/* ---------- Hero pointer spotlight ---------- */
if (!reducedMotion) {
  const hero = document.querySelector(".hero");
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    hero.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  });
}

/* ---------- Playwright X-Ray Inspector ---------- */
let xrayOn = false;
let xrayLast = null;
function locatorFor(el) {
  const tag = el.tagName.toLowerCase();
  const name = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 34);
  if (tag === "button") return `page.getByRole('button', { name: '${name}' })`;
  if (tag === "a") return `page.getByRole('link', { name: '${name}' })`;
  if (tag === "input") return `page.getByRole('textbox', { name: '${el.id || "input"}' })`;
  if (/^h[1-3]$/.test(tag)) return `page.getByRole('heading', { name: '${name}' })`;
  if (el.id) return `page.locator('#${el.id}')`;
  return `page.locator('${tag}${el.classList[0] ? "." + el.classList[0] : ""}')`;
}
function toggleXray(force) {
  xrayOn = typeof force === "boolean" ? force : !xrayOn;
  document.body.classList.toggle("xray-on", xrayOn);
  $("xray-toggle").setAttribute("aria-pressed", String(xrayOn));
  $("xray-tip").hidden = !xrayOn;
  if (!xrayOn && xrayLast) { xrayLast.classList.remove("xray-hit"); xrayLast = null; }
  showToast(xrayOn ? "⌖ X-Ray ON — hover any element to inspect its Playwright locator" : "⌖ X-Ray OFF");
}
$("xray-toggle").addEventListener("click", () => toggleXray());
document.addEventListener("pointermove", (e) => {
  if (!xrayOn) return;
  const target = e.target.closest("button, a, input, h1, h2, h3, article, .runner, .shop");
  if (xrayLast && xrayLast !== target) xrayLast.classList.remove("xray-hit");
  const tip = $("xray-tip");
  if (!target) { tip.hidden = true; xrayLast = null; return; }
  xrayLast = target;
  target.classList.add("xray-hit");
  const r = target.getBoundingClientRect();
  tip.innerHTML = `<code>${locatorFor(target)}</code><small>&lt;${target.tagName.toLowerCase()}&gt; · ${Math.round(r.width)}×${Math.round(r.height)}px</small>`;
  tip.hidden = false;
  tip.style.left = `${Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 12)}px`;
  tip.style.top = `${Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 12)}px`;
});

/* ---------- QA Command Palette (Ctrl+K / Cmd+K) ---------- */
const commands = [
  { name: "run-tests", hint: "Execute the 11-check self-test suite", run: () => { scrollTo({ top: 0 }); runTests(); } },
  { name: "plant-bug", hint: "Sabotage the email link & catch it", run: () => { scrollTo({ top: 0 }); $("sabotage").click(); } },
  { name: "toggle-xray", hint: "Playwright locator X-Ray overlay", run: () => toggleXray() },
  { name: "open-report", hint: "Jump to the 4-suite test report", run: () => $("report").scrollIntoView() },
  { name: "open-bug-lab", hint: "Jump to the 3-bug checkout arcade", run: () => $("break").scrollIntoView() },
  { name: "copy-email", hint: "Copy prathameshmohite322@gmail.com", run: () => $("copy").click() },
  { name: "open-linkedin", hint: "Open LinkedIn profile in a new tab", run: () => window.open($("linkedin").href, "_blank", "noopener") },
  { name: "download-resume", hint: "Download Prathamesh-Mohite-Resume.pdf", run: () => $("resume").click() },
];
function renderCommands(q = "") {
  const term = q.trim().toLowerCase();
  const list = commands.filter((c) => c.name.includes(term) || c.hint.toLowerCase().includes(term));
  $("cmd-list").replaceChildren(...list.map((c) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.innerHTML = `<span>${c.name}</span><small>${c.hint}</small>`;
    btn.addEventListener("click", () => { closeCmd(); c.run(); });
    li.append(btn);
    return li;
  }));
}
function openCmd() {
  $("cmd-backdrop").hidden = false;
  $("cmd-input").value = "";
  renderCommands();
  $("cmd-input").focus();
}
function closeCmd() { $("cmd-backdrop").hidden = true; }
$("cmd-toggle").addEventListener("click", openCmd);
$("cmd-close").addEventListener("click", closeCmd);
$("cmd-backdrop").addEventListener("click", (e) => { if (e.target === $("cmd-backdrop")) closeCmd(); });
$("cmd-input").addEventListener("input", (e) => renderCommands(e.target.value));
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("cmd-backdrop").hidden ? openCmd() : closeCmd(); }
  if (e.key === "Escape" && !$("cmd-backdrop").hidden) closeCmd();
});

/* ---------- Animated typing hero tagline ---------- */
if (!reducedMotion && $("typed-role")) {
  const phrases = [
    "QA automation engineer — Pune, India",
    "Playwright · Selenium · Appium · Rest Assured",
    "Breaking bugs before production ships",
    "Web · Mobile · API · SQL validation",
  ];
  let pIdx = 0, cIdx = phrases[0].length, deleting = false;
  setInterval(() => {
    const phrase = phrases[pIdx];
    if (!deleting) {
      cIdx++;
      if (cIdx > phrase.length + 14) deleting = true;
    } else {
      cIdx--;
      if (cIdx <= 0) { deleting = false; pIdx = (pIdx + 1) % phrases.length; }
    }
    $("typed-role").textContent = phrase.slice(0, Math.min(cIdx, phrase.length));
  }, 65);
}

/* ---------- Scroll-reveal animations ---------- */
const revealEls = document.querySelectorAll(".stage, .suite-panel, .defect-panel, .shop, .job-card, .skill-card, .contact-terminal");
if (!reducedMotion && "IntersectionObserver" in window) {
  revealEls.forEach((el, i) => {
    el.classList.add("reveal");
    el.style.transitionDelay = `${(i % 4) * 55}ms`;
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealEls.forEach((el) => io.observe(el));
}

/* ---------- 3D tilt cards with pointer glare ---------- */
if (!reducedMotion) {
  document.querySelectorAll(".runner, .shop, .job-card, .skill-card, .suite-panel").forEach((card) => {
    card.classList.add("tilt-card");
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty("--gx", `${x * 100}%`);
      card.style.setProperty("--gy", `${y * 100}%`);
      card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 6}deg)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}
