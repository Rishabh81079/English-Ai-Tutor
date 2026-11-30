const $ = (id) => document.getElementById(id);
const modes = [
  "Talk with Rishabh",
  "Grammar Practice",
  "Hindi to English",
  "Shadowing",
  "Vocabulary",
  "Role-play",
  "Ask Rishabh",
];
const grammar = [
  "Simple present",
  "Present continuous",
  "Present perfect",
  "Present perfect continuous",
  "Simple past",
  "Past continuous",
  "Past perfect",
  "Past perfect continuous",
  "Simple future",
  "Future continuous",
  "Future perfect",
  "Future perfect continuous",
  "Conditionals",
  "Modal verbs",
  "Modal perfect",
  "Articles",
  "Prepositions",
  "Pronouns",
  "Subject-verb agreement",
  "Passive voice",
  "Reported speech",
  "Gerunds and infinitives",
  "Relative clauses",
  "Question tags",
  "Conjunctions",
  "Comparatives",
  "Phrasal verbs",
  "Since vs for",
  "Brought vs bought",
  "Me vs I",
  "Present perfect vs simple past",
];
let mode = modes[0],
  history = [],
  busy = false;
let data;
try {
  data = JSON.parse(localStorage.getItem("rishabh-progress")) || {
    sessions: 0,
    words: [],
    mistakes: {},
    completed: [],
  };
} catch {
  data = { sessions: 0, words: [], mistakes: {}, completed: [] };
}
const save = () =>
  localStorage.setItem("rishabh-progress", JSON.stringify(data));
function bubble(text, who = "coach") {
  const el = document.createElement("div");
  el.className = "bubble " + who;
  el.textContent = text;
  $("chat").append(el);
  $("chat").scrollTop = $("chat").scrollHeight;
}
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = Number($("speed").value);
  speechSynthesis.speak(u);
}
function choose(m) {
  mode = m;
  history = [];
  $("heading").textContent = m;
  $("chat").replaceChildren();
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("active", b.textContent === m));
  const topics =
    m === modes[1]
      ? grammar
      : m === "Role-play"
        ? [
            "Shopping",
            "Job interview",
            "Business meeting",
            "Travel",
            "Restaurant",
          ]
        : [
            "Daily routine",
            "Opinions",
            "Work",
            "Travel",
            "Everyday conversation",
          ];
  $("topic").replaceChildren(...topics.map((t) => new Option(t, t)));
  $("lesson").textContent =
    "Choose a topic and press Start practice, or speak directly. You can repeat the corrected sentence aloud.";
  bubble("Hi! I am Rishabh. Ready to practice?");
}
modes.forEach((m) => {
  const b = document.createElement("button");
  b.textContent = m;
  b.onclick = () => {
    if (!busy) { if (listening) finishVoice(false); choose(m); }
  };
  $("nav").append(b);
});
choose(mode);
async function send(msg) {
  if (busy || !msg.trim()) return;
  busy = true;
  $("send").disabled = true;
  $("status").textContent = "Rishabh is thinking…";
  bubble(msg, "user");
  $("message").value = "";
  try {
    const r = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: msg,
        mode,
        topic: $("topic").value,
        level: $("level").value,
        language: $("language").value,
        history,
      }),
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    const reply = String(d.reply || "");
    bubble(
      [
        reply,
        d.correction ? "Natural English: " + d.correction : "",
        d.explanation ? "Explanation: " + d.explanation : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    );
    history.push(
      { role: "user", content: msg },
      { role: "assistant", content: JSON.stringify(d) },
    );
    data.sessions++;
    if (d.mistake)
      data.mistakes[d.mistake] = (data.mistakes[d.mistake] || 0) + 1;
    if (mode === "Vocabulary" && !msg.startsWith("Start")) data.words.push(msg);
    save();
    speak([d.correction, reply].filter(Boolean).join(". "));
    $("status").textContent = "Ready for your next turn.";
  } catch (e) {
    $("status").textContent = e.message;
    $("message").value = msg;
  } finally {
    busy = false;
    $("send").disabled = false;
  }
}
// Keep a voice turn open for five seconds after the last recognized speech.
const PAUSE_DURATION = 5000;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition, silenceTimer, restartTimer, listening = false;
let committed = "", current = "", deadline = 0;
function transcript() { return [committed, current].filter(Boolean).join(" ").trim(); }
function finishVoice(submit = false) {
  listening = false;
  clearTimeout(silenceTimer);
  clearTimeout(restartTimer);
  const msg = transcript();
  const old = recognition;
  recognition = undefined;
  if (old) { try { old.abort(); } catch {} }
  if (msg) $("message").value = msg;
  committed = current = "";
  $("status").textContent = "Microphone stopped.";
  if (submit && msg) send(msg);
}
function resetSilenceTimer() {
  clearTimeout(silenceTimer);
  deadline = Date.now() + PAUSE_DURATION;
  silenceTimer = setTimeout(() => finishVoice(true), PAUSE_DURATION);
}
function startRecognition() {
  if (!listening || busy) return;
  const r = new SR();
  recognition = r;
  r.lang = "en-US";
  r.continuous = true;
  r.interimResults = true;
  r.onresult = (e) => {
    if (!listening || recognition !== r) return;
    current = Array.from(e.results, x => x[0].transcript.trim()).join(" ");
    $("message").value = transcript();
    resetSilenceTimer();
  };
  r.onspeechstart = () => {
    if (listening && recognition === r) { clearTimeout(silenceTimer); deadline = 0; }
  };
  r.onspeechend = () => {
    if (listening && recognition === r && transcript()) resetSilenceTimer();
  };
  r.onerror = (e) => {
    if (!listening || recognition !== r) return;
    if (e.error === "no-speech") return;
    finishVoice(false);
    $("status").textContent = "Microphone error: " + e.error;
  };
  r.onend = () => {
    if (!listening || recognition !== r) return;
    committed = transcript(); current = "";
    if (committed && !deadline) resetSilenceTimer();
    if (deadline && Date.now() >= deadline) { finishVoice(true); return; }
    restartTimer = setTimeout(startRecognition, 150);
  };
  try { r.start(); $("status").textContent = "Listening… (5-second pause)"; }
  catch (e) { finishVoice(false); $("status").textContent = e.message; }
}
$("send").onclick = () => {
  if (listening) finishVoice(false);
  send($("message").value);
};
$("start").onclick = () => {
  if (listening) finishVoice(false);
  send("Start a new practice exercise.");
};
$("stop").onclick = () => {
  window.speechSynthesis?.cancel();
  if (listening) finishVoice(false);
};
$("mic").onclick = () => {
  if (!SR) { $("status").textContent = "Speech recognition unavailable. Try Chrome or Edge, or type."; return; }
  if (busy || listening) return;
  window.speechSynthesis?.cancel();
  committed = current = "";
  deadline = 0;
  listening = true;
  startRecognition();
};
$("progress").onclick = () => {
  const s = $("stats");
  s.hidden = false;
  s.replaceChildren();
  const h = document.createElement("h3");
  h.textContent = "Your progress";
  s.append(h);
  const p = document.createElement("p");
  p.textContent = `Practice turns: ${data.sessions} • Completed topics: ${data.completed.length}\nVocabulary queries: ${data.words.join(", ") || "None"}\nMistakes: ${
    Object.entries(data.mistakes)
      .map(([k, v]) => k + " (" + v + ")")
      .join(", ") || "None"
  }\nCompleted: ${data.completed.join(", ") || "None"}`;
  p.style.whiteSpace = "pre-wrap";
  s.append(p);
  const b = document.createElement("button");
  b.textContent = "Mark current topic complete";
  b.onclick = () => {
    const t = mode + ": " + $("topic").value;
    if (!data.completed.includes(t)) data.completed.push(t);
    save();
    $("progress").click();
  };
  s.append(b);
  s.scrollIntoView({ behavior: "smooth" });
};
