const PAGE = `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JARVIS AI</title>

<style>
* { box-sizing: border-box; }

body {
  margin: 0;
  background: radial-gradient(circle at top, #12344d, #050d19);
  color: #dff6ff;
  font-family: Arial, sans-serif;
  min-height: 100vh;
  padding: 20px;
}

main {
  max-width: 650px;
  margin: auto;
  text-align: center;
}

h1 {
  color: #65e4ff;
  letter-spacing: 8px;
  font-size: 42px;
}

.orb {
  width: 145px;
  height: 145px;
  border-radius: 50%;
  margin: 25px auto;
  background: radial-gradient(circle, white, #00bfff, #003355);
  box-shadow: 0 0 40px #00bfff;
}

.live {
  animation: pulse 1s infinite alternate;
}

@keyframes pulse {
  to {
    box-shadow: 0 0 70px #00dfff;
    transform: scale(1.05);
  }
}

input, button, select {
  font-size: 16px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid #286181;
}

input, select {
  background: #102438;
  color: white;
}

button {
  background: #65e4ff;
  color: #052033;
  font-weight: bold;
  cursor: pointer;
}

button:disabled {
  opacity: 0.5;
}

#key {
  width: 100%;
  margin-bottom: 12px;
}

#chat {
  height: 300px;
  overflow: auto;
  text-align: left;
  background: #102438;
  border-radius: 16px;
  padding: 14px;
  margin: 15px 0;
}

.msg {
  background: #17354c;
  padding: 12px;
  border-radius: 12px;
  margin: 8px 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.you {
  background: #293953;
}

form {
  display: flex;
  gap: 8px;
}

#input {
  flex: 1;
  min-width: 0;
}

#status {
  font-size: 14px;
  color: #91b9ce;
}
</style>
</head>

<body>
<main>

<h1>JARVIS</h1>
<p>AI Voice Assistant</p>

<div class="orb" id="orb"></div>

<input
  id="key"
  type="password"
  placeholder="Enter Gemini API Key"
  autocomplete="off"
>

<div>
  <select id="lang" aria-label="Voice language">
    <option value="hi-IN">हिंदी</option>
    <option value="en-US">English</option>
  </select>

  <button id="mic">🎙 Start Listening</button>
</div>

<p id="status" role="status">Ready</p>

<div id="chat" role="log" aria-live="polite"></div>

<form id="form">
  <input
    id="input"
    placeholder="Ask JARVIS..."
    maxlength="8000"
    required
  >
  <button id="send">Send</button>
</form>

<p>
  <label>
    <input type="checkbox" id="voice" checked>
    Spoken replies
  </label>
</p>

<button id="clear">Clear Chat</button>

<p>API key aur sawaal Cloudflare Worker ke zariye Gemini API ko bheje jaate hain.</p>

</main>

<script>
const $ = id => document.getElementById(id);

const Recognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

const rec = Recognition ? new Recognition() : null;

let history = [];
let listening = false;
let active = false;
let busy = false;
let speaking = false;
let retry;
let generation = 0;
let speechId = 0;

function log(text, who) {
  const el = document.createElement("div");

  el.className =
    "msg" + (who === "You" ? " you" : "");

  el.textContent = who + ": " + text;

  $("chat").appendChild(el);
  $("chat").scrollTop = $("chat").scrollHeight;
}

function resume() {
  clearTimeout(retry);

  if (!rec || !listening || active || busy || speaking) {
    return;
  }

  retry = setTimeout(() => {
    if (!listening || active || busy || speaking) {
      return;
    }

    try {
      active = true;
      rec.lang = $("lang").value;
      rec.start();
    } catch {
      active = false;
      listening = false;
      $("mic").textContent = "🎙 Start Listening";
      $("status").textContent =
        "Microphone start failed. Try again.";
    }
  }, 800);
}

function stop() {
  listening = false;
  clearTimeout(retry);

  if (rec && active) {
    try {
      rec.abort();
    } catch {}
  }

  $("mic").textContent = "🎙 Start Listening";
  $("status").textContent = "Stopped";
  $("orb").classList.remove("live");
}

if (rec) {
  rec.continuous = true;
  rec.interimResults = false;

  rec.onstart = () => {
    if (!listening || busy || speaking) {
      rec.abort();
      return;
    }

    $("status").textContent = "Listening...";
    $("orb").classList.add("live");
  };

  rec.onresult = e => {
    if (!listening || busy || speaking) return;

    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) {
        ask(e.results[i][0].transcript);
        break;
      }
    }
  };

  rec.onend = () => {
    active = false;
    $("orb").classList.remove("live");

    if (listening && !busy && !speaking) {
      $("status").textContent = "Reconnecting...";
    }

    resume();
  };

  rec.onerror = e => {
    if ([
      "not-allowed",
      "service-not-allowed",
      "audio-capture",
      "network"
    ].includes(e.error)) {
      stop();
      $("status").textContent = "Voice error: " + e.error;
    }
  };

  $("mic").onclick = () => {
    if (listening) {
      stop();
      return;
    }

    if (!$("key").value.trim()) {
      $("status").textContent = "Enter your Gemini API key first.";
      return;
    }

    listening = true;
    $("mic").textContent = "Stop Listening";
    $("status").textContent = "Starting...";
    resume();
  };
} else {
  $("mic").disabled = true;
  $("status").textContent =
    "Voice unsupported. Try Chrome or Edge.";
}

function speak(text) {
  if (!$("voice").checked || !window.speechSynthesis) {
    resume();
    return;
  }

  const id = ++speechId;
  speaking = true;
  clearTimeout(retry);

  if (rec && active) {
    try {
      rec.abort();
    } catch {}
  }

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang =
    /[\\u0900-\\u097F]/.test(text) ? "hi-IN" : "en-US";

  const finish = () => {
    if (id !== speechId) return;

    speaking = false;
    $("status").textContent =
      listening ? "Reconnecting..." : "Ready";

    resume();
  };

  utterance.onend = finish;
  utterance.onerror = finish;

  $("status").textContent = "Speaking...";
  speechSynthesis.speak(utterance);
}

async function ask(raw) {
  const text = raw.trim();

  if (!text || busy) return;

  const key = $("key").value.trim();

  if (!key) {
    stop();
    $("status").textContent = "Enter your Gemini API key first.";
    return;
  }

  busy = true;
  clearTimeout(retry);

  if (rec && active) {
    try {
      rec.abort();
    } catch {}
  }

  if (speaking && window.speechSynthesis) {
    ++speechId;
    speaking = false;
    speechSynthesis.cancel();
  }

  const turn = generation;

  log(text, "You");

  $("status").textContent = "Thinking...";
  $("send").disabled = true;

  const messages = [
    ...history,
    { role: "user", content: text }
  ].slice(-15);

  try {
    const response = await fetch("/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ key, messages })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }

    if (turn !== generation) return;

    history = [
      ...messages,
      { role: "assistant", content: data.reply }
    ].slice(-14);

    log(data.reply, "JARVIS");
    speak(data.reply);

  } catch (e) {
    if (turn === generation) {
      log(e.message, "Error");
    }

  } finally {
    busy = false;
    $("send").disabled = false;

    if (!speaking) {
      $("status").textContent =
        listening ? "Reconnecting..." : "Ready";

      resume();
    }
  }
}

$("form").onsubmit = e => {
  e.preventDefault();

  if (busy) return;

  const text = $("input").value;
  $("input").value = "";

  ask(text);
};

$("clear").onclick = () => {
  generation++;
  history = [];
  $("chat").replaceChildren();

  if (speaking && window.speechSynthesis) {
    ++speechId;
    speaking = false;
    speechSynthesis.cancel();
  }

  resume();
};

$("voice").onchange = () => {
  if (!$("voice").checked && speaking) {
    ++speechId;
    speaking = false;
    speechSynthesis.cancel();
    resume();
  }
};

log("Namaste! Enter your Gemini API key to begin.", "JARVIS");
</script>

</body>
</html>`;

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return new Response(PAGE, {
        headers: {
          "Content-Type": "text/html; charset=utf-8"
        }
      });
    }

    if (request.method !== "POST" || url.pathname !== "/") {
      return new Response("Not found", { status: 404 });
    }

    try {
      const { key, messages } = await request.json();

      if (
        typeof key !== "string" ||
        !key.trim() ||
        !Array.isArray(messages) ||
        messages.length < 1 ||
        messages.length > 15
      ) {
        return Response.json(
          { error: "API key or messages missing." },
          { status: 400 }
        );
      }

      const valid = messages.every(m =>
        m &&
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string" &&
        m.content.length <= 12000
      );

      if (!valid) {
        return Response.json(
          { error: "Invalid messages." },
          { status: 400 }
        );
      }

      const contents = messages.map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }]
      }));

      const model = "gemini-3.5-flash-lite";
      const endpoint =
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key.trim()
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text:
                  "You are JARVIS, a helpful voice assistant. " +
                  "Reply in the user's language, including Hindi " +
                  "and English. Keep answers clear."
              }
            ]
          },
          contents,
          generationConfig: {
            maxOutputTokens: 600
          }
        })
      });

      const data = await response.json();

      if (!response.ok) {
        const apiMsg = data?.error?.message || "Check your Gemini API key.";
        return Response.json(
          {
            error: `Gemini API error (${response.status}): ${apiMsg}`
          },
          { status: 502 }
        );
      }

      const parts = data?.candidates?.[0]?.content?.parts || [];
      const reply = parts
        .map(p => (typeof p?.text === "string" ? p.text : ""))
        .join("")
        .trim();

      return Response.json({
        reply: reply || "No response received."
      });

    } catch {
      return Response.json(
        { error: "Request failed. Please try again." },
        { status: 500 }
      );
    }
  }
};
