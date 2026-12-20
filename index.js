
export default {
  async fetch(request) {
    if (request.method === "POST") {
      try {
        const { key, messages } = await request.json();

        if (!key || !Array.isArray(messages)) {
          return Response.json(
            { error: "API key and messages required" },
            { status: 400 }
          );
        }

        const response = await fetch(
          "https://api.openai.com/v1/responses",
          {
            method: "POST",
            headers: {
              "Authorization": "Bearer " + key,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              instructions:
                "You are JARVIS. Help the user in Hindi or English.",
              input: messages.slice(-15),
              max_output_tokens: 600,
              store: false
            })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          return Response.json(
            { error: "OpenAI API error: " + response.status },
            { status: 502 }
          );
        }

        let reply = "";

        for (const item of data.output || []) {
          for (const part of item.content || []) {
            if (part.type === "output_text") {
              reply += part.text;
            }
          }
        }

        return Response.json({ reply: reply || "No reply received." });
      } catch {
        return Response.json(
          { error: "Request failed" },
          { status: 500 }
        );
      }
    }

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JARVIS AI</title>
<style>
*{box-sizing:border-box}
body{
  margin:0;background:#050d19;color:#b9efff;
  font-family:Arial,sans-serif;text-align:center;padding:20px
}
main{max-width:600px;margin:auto}
h1{letter-spacing:8px;color:#65e4ff}
.orb{
  width:140px;height:140px;border-radius:50%;
  margin:25px auto;
  background:radial-gradient(circle,white,#00bfff,#003355);
  box-shadow:0 0 35px #00bfff;
  animation:glow 2s infinite alternate
}
@keyframes glow{
  to{box-shadow:0 0 65px #00bfff}
}
input,button,select{
  padding:12px;border-radius:12px;font-size:16px;
  border:1px solid #286181
}
input,select{
  background:#102438;color:white
}
button{
  background:#65e4ff;color:#052033;
  font-weight:bold;cursor:pointer
}
#key{width:100%;margin-bottom:12px}
#chat{
  height:300px;overflow:auto;text-align:left;
  background:#102438;border-radius:16px;
  padding:14px;margin:15px 0
}
.msg{
  background:#17354c;padding:12px;border-radius:12px;
  margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere
}
.you{background:#293953}
form{display:flex;gap:8px}
#input{flex:1;min-width:0}
#status{font-size:14px;color:#91b9ce}
</style>
</head>
<body>
<main>
<h1>JARVIS</h1>
<p>AI Voice Assistant</p>
<div class="orb"></div>

<input id="key" type="password"
 placeholder="Enter your NEW OpenAI API key"
 autocomplete="off">

<div>
<select id="lang">
<option value="hi-IN">हिंदी</option>
<option value="en-US">English</option>
</select>
<button id="mic">🎙 Start Listening</button>
</div>

<p id="status" role="status">Ready</p>
<div id="chat" role="log"></div>

<form id="form">
<input id="input" placeholder="Ask JARVIS..." required>
<button id="send">Send</button>
</form>

<p><label>
<input type="checkbox" id="voice" checked> Spoken replies
</label></p>
<button id="clear">Clear Chat</button>
</main>

<script>
const $ = id => document.getElementById(id);
let history = [];
let listening = false;
let active = false;
let busy = false;
let speaking = false;
let retry;
let generation = 0;

function log(text, who) {
  const el = document.createElement("div");
  el.className = "msg" + (who === "You" ? " you" : "");
  el.textContent = who + ": " + text;
  $("chat").appendChild(el);
  $("chat").scrollTop = $("chat").scrollHeight;
}

const Recognition = window.SpeechRecognition ||
  window.webkitSpeechRecognition;
const rec = Recognition ? new Recognition() : null;

function resume() {
  clearTimeout(retry);
  if (!rec || !listening || active || busy || speaking) return;
  retry = setTimeout(() => {
    if (!listening || active || busy || speaking) return;
    try {
      active = true;
      rec.lang = $("lang").value;
      rec.start();
    } catch {
      active = false;
      $("status").textContent = "Could not start microphone.";
      listening = false;
      $("mic").textContent = "🎙 Start Listening";
    }
  }, 800);
}

function stop() {
  listening = false;
  clearTimeout(retry);
  if (rec && active) {
    try { rec.abort(); } catch {}
  }
  $("mic").textContent = "🎙 Start Listening";
  $("status").textContent = "Stopped";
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
    resume();
  };

  rec.onerror = e => {
    if (["not-allowed","service-not-allowed",
         "audio-capture","network"].includes(e.error)) {
      stop();
      $("status").textContent = "Voice error: " + e.error;
    }
  };

  $("mic").onclick = () => {
    if (listening) {
      stop();
    } else {
      listening = true;
      $("mic").textContent = "Stop Listening";
      $("status").textContent = "Starting...";
      resume();
    }
  };
} else {
  $("mic").disabled = true;
  $("status").textContent = "Voice unsupported. Try Chrome.";
}

function speak(text) {
  if (!$("voice").checked || !window.speechSynthesis) {
    resume();
    return;
  }

  speaking = true;
  if (rec && active) {
    try { rec.abort(); } catch {}
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = /[\\u0900-\\u097F]/.test(text)
    ? "hi-IN" : "en-US";

  const finish = () => {
    speaking = false;
    $("status").textContent = listening ? "Listening..." : "Ready";
    resume();
  };

  utterance.onend = finish;
  utterance.onerror = finish;
  $("status").textContent = "Speaking...";
  speechSynthesis.speak(utterance);
}

async function ask(raw) {
  const text = raw.trim();
  if (!text || busy || speaking) return;

  const key = $("key").value.trim();
  if (!key) {
    $("status").textContent = "Enter your API key first.";
    stop();
    return;
  }

  busy = true;
  clearTimeout(retry);
  if (rec && active) {
    try { rec.abort(); } catch {}
  }

  const turn = generation;
  log(text, "You");
  $("status").textContent = "Thinking...";
  $("send").disabled = true;

  const messages = [...history, {
    role:"user",content:text
  }].slice(-15);

  try {
    const response = await fetch(location.pathname, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({key,messages})
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    if (turn !== generation) return;

    history = [...messages, {
      role:"assistant",content:data.reply
    }].slice(-14);

    log(data.reply, "JARVIS");
    speak(data.reply);
  } catch (e) {
    if (turn === generation) log(e.message, "Error");
  } finally {
    busy = false;
    $("send").disabled = false;
    if (!speaking) {
      $("status").textContent = listening ? "Reconnecting..." : "Ready";
      resume();
    }
  }
}

$("form").onsubmit = e => {
  e.preventDefault();
  const text = $("input").value;
  $("input").value = "";
  ask(text);
};

$("clear").onclick = () => {
  generation++;
  history = [];
  $("chat").replaceChildren();
};

log("Namaste! Enter your API key to begin.", "JARVIS");
</script>
</body>
</html>`;

    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8"
      }
    });
  }
};
