// TikTok Studio upload-page helpers. A navigation wipes them, so run this
// whole file through javascript_tool again after every page load.

var wait = (ms) => new Promise((s) => setTimeout(s, ms));

// Picks the suggestion whose first line is exactly the tag, so it becomes a
// real tag rather than plain text.
window.pickTag = (tag) => {
  const items = [...document.querySelectorAll(".hashtag-suggestion-item")];
  const it = items.find((e) => e.innerText.split("\n")[0].trim() === tag);
  if (!it)
    return "no match: " + items.map((e) => e.innerText.split("\n")[0]).slice(0, 5).join(",");
  for (const t of ["mousedown", "mouseup", "click"])
    it.dispatchEvent(new MouseEvent(t, { bubbles: true }));
  return "picked";
};

// The sound picker exists twice in the DOM; only the visible one answers.
window._vis = () => {
  const inp = [...document.querySelectorAll('input[placeholder="Search sounds"]')].find(
    (i) => i.offsetParent,
  );
  let m = inp;
  while (m && !(m.querySelectorAll && [...m.querySelectorAll("button")].some((b) => b.innerText.trim() === "Use")))
    m = m.parentElement;
  return m;
};
// Rows hold non-breaking spaces, so names are matched after collapsing them.
window._rows = () =>
  [..._vis().querySelectorAll("button")]
    .filter((b) => b.innerText.trim() === "Use")
    .map((b) => {
      let p = b;
      for (let i = 0; i < 4; i++) p = p.parentElement;
      return [b, p.innerText.replace(/\s+/g, " ").replace(/ Use$/, "")];
    });
// "Sound Add sound" until one applies; read this, not a screenshot, which lags.
window._sound = () =>
  [...document.querySelectorAll("div")]
    .find((d) => d.innerText && d.innerText.startsWith("Sound\n"))
    ?.innerText.replace(/\s+/g, " ")
    .slice(0, 90);
window._pick = async (name) => {
  const r = _rows().find((r) => r[1] === name || r[1].startsWith(name));
  if (!r) return "none";
  r[0].click();
  await wait(5000);
  return _sound();
};

// _when(9, "20", "10"): day of the month, hour and minute as the picker
// shows them. Since December 2026 the date and time are Picker dropdowns
// whose items take a plain click; read the returned values before Schedule.
window._when = async (day, hh, mm, nextMonth) => {
  document.querySelector("input[value=schedule]").click();
  await wait(1500);
  const trig = () => [...document.querySelectorAll(".schedule-picker .Picker__trigger")];
  trig()[0].scrollIntoView({ block: "center" });
  await wait(500);
  trig()[0].click();
  await wait(1000);
  const panel = () => [...document.querySelectorAll(".Picker__panel")].find((p) => p.offsetParent);
  if (nextMonth) {
    const next = [...panel().querySelectorAll("button")].find((b) => b.textContent.trim() === "›");
    if (!next) return "no next-month button";
    next.click();
    await wait(800);
  }
  // The grid also shows the end of last month and the start of next, greyed:
  // a high day is the last match, a low one the first.
  const cells = [...panel().querySelectorAll("*")].filter(
    (e) => e.children.length === 0 && e.textContent.trim() === String(day),
  );
  if (!cells.length) return "no day cell";
  (day >= 15 ? cells[cells.length - 1] : cells[0]).click();
  await wait(1000);
  trig()[1].click();
  await wait(1000);
  const cols = [...document.querySelectorAll(".TimePicker__column")].filter((c) => c.offsetParent);
  for (const [col, txt] of [[cols[0], hh], [cols[1], mm]]) {
    const b = [...col.querySelectorAll(".TimePicker__item")].find((b) => b.textContent.trim() === txt);
    b.scrollIntoView({ block: "center" });
    await wait(400);
    b.click();
    await wait(800);
  }
  return [...document.querySelectorAll(".Picker__value")].map((e) => e.textContent);
};

// Everything to read before pressing Schedule. btn must be ["Schedule"]: a
// stray click can flip the post to Now and the button to Post.
window._check = async () => {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  document.activeElement && document.activeElement.blur();
  await wait(800);
  const ed = document.querySelector(".public-DraftEditor-content");
  return {
    btn: [...document.querySelectorAll("button")]
      .filter((b) => b.offsetParent && ["Schedule", "Post"].includes(b.innerText.trim()))
      .map((b) => b.innerText.trim()),
    sched: document.querySelector("input[value=schedule]").checked,
    when: [...document.querySelectorAll(".Picker__value")].map((e) => e.textContent),
    title: document.querySelector('input[placeholder="Add a catchy title"]').value,
    desc: ed.innerText,
    tags: [...ed.querySelectorAll('[class*="mention"]')].map((e) => e.innerText),
    sound: _sound(),
    photos: document.body.innerText.match(/\d+\/\d+(?=\s)/g),
  };
};
"studio helpers loaded";
