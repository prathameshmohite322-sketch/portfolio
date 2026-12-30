const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Experience: August 2024 is month 1, current month included ---------- */
function experienceText(now) {
  const total = (now.getFullYear() - 2024) * 12 + now.getMonth() - 6;
  const plural = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  const months = total % 12;
  return plural(Math.floor(total / 12), "year") + (months ? ` ${plural(months, "month")}` : "");
}
$("experience").textContent = experienceText(new Date());

/* ---------- Work details ---------- */
document.querySelectorAll("[data-open]").forEach((button) => {
  button.addEventListener("click", () => $(button.dataset.open).showModal());
});
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    const box = dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom;
    if (event.target === dialog && outside) dialog.close();
  });
});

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
  ["Page has one main heading", () => {
    const count = document.querySelectorAll("h1").length;
    assert(count === 1, `Expected 1, received ${count}`);
  }],
  ["Every menu link goes somewhere", () => {
    const broken = [...document.querySelectorAll("nav a")]
      .filter((a) => !document.querySelector(a.getAttribute("href")));
    assert(!broken.length, `Broken: ${broken.map((a) => a.textContent).join(", ")}`);
  }],
  ["Every button has a name", () =>
    assert([...document.querySelectorAll("button")]
      .every((b) => (b.getAttribute("aria-label") || b.textContent).trim()), "Found an unnamed button")],
  ["Text is easy to read", () => {
    const style = getComputedStyle(document.body);
    const [hi, lo] = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    assert(ratio >= 4.5, `Expected 4.5:1 contrast, received ${ratio.toFixed(2)}:1`);
  }],
  ["Layout fits this screen", () => {
    const { scrollWidth, clientWidth } = document.documentElement;
    assert(scrollWidth <= clientWidth, `Overflows by ${scrollWidth - clientWidth}px`);
  }],
  ["Resume link is a PDF download", () => {
    const link = $("resume");
    assert(link.getAttribute("href").endsWith(".pdf") && link.hasAttribute("download"), "Resume link is broken");
  }],
  ["Recruiter can email me", () => {
    const href = $("email").getAttribute("href");
    assert(/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(href), `Expected a mailto link, received "${href}"`);
  }],
];

function renderIdle() {
  $("results").replaceChildren(...tests.map(([name]) => {
    const row = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = name;
    row.append(label);
    return row;
  }));
}

async function runTests() {
  $("run").disabled = $("sabotage").disabled = true;
  renderIdle();
  $("summary").textContent = "Running";
  let failed = 0;
  for (const [i, [, test]] of tests.entries()) {
    if (!reducedMotion) await new Promise((resolve) => setTimeout(resolve, 160));
    const row = $("results").children[i];
    try {
      test();
      row.className = "pass";
    } catch (error) {
      failed++;
      row.className = "fail";
      const detail = document.createElement("small");
      detail.textContent = `Failed. ${error.message}`;
      row.append(detail);
    }
  }
  $("summary").textContent = failed
    ? `${failed} failed, ${tests.length - failed} passed`
    : `${tests.length} passed`;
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

/* ---------- Deliberately buggy checkout ---------- */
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
