function jarvisApp() {
  const $ = id => document.getElementById(id);
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  let listening = false;
  let active = false;
  let speaking = false;
  let retry;
  let rec;

  function log(text, who) {
    const div = document.createElement("div");
    div.className = who === "You" ? "message you" : "message";
    div.textContent = who + ": " + text;
    $("chat").appendChild(div);
    $("chat").scrollTop = $("chat").scrollHeight;
  }

  function resume() {
    clearTimeout(retry);
    if (!rec || !listening || active || speaking) return;

    retry = setTimeout(() => {
      if (!listening || active || speaking) return;

      try {
        active = true;
        rec.lang = $("lang").value;
        rec.start();
      } catch {
        active = false;
        listening = false;
        $("mic").textContent = "Start Listening";
        $("status").textContent = "Microphone start failed.";
      }
    }, 800);
  }

  function stop() {
    listening = false;
    clearTimeout(retry);
    if (rec && active) {
      try { rec.abort(); } catch {}
    }
    $("mic").textContent = "Start Listening";
    $("status").textContent = "Stopped";
    $("orb").classList.remove("live");
  }

  function reply(text) {
    log(text, "JARVIS");

    if (!$("voice").checked || !window.speechSynthesis) {
      resume();
      return;
    }

    speaking = true;
    if (rec && active) {
      try { rec.abort(); } catch {}
    }

    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = $("lang").value;

    const finish = () => {
      speaking = false;
      $("status").textContent = listening ? "Listening..." : "Ready";
      resume();
    };

    speech.onend = finish;
    speech.onerror = finish;
    $("status").textContent = "Speaking...";
    speechSynthesis.speak(speech);
  }

  function answer(raw) {
    const text = raw.trim();
    if (!text) return;

    log(text, "You");
    const s = text.toLowerCase();

    if (s.includes("stop listening")) {
      stop();
      return;
    }

    if (s.includes("time") || s.includes("समय") || s.includes("बजे")) {
      reply("Time is " + new Date().toLocaleTimeString());
    } else if (s.includes("date") || s.includes("तारीख")) {
      reply("Today is " + new Date().toLocaleDateString());
    } else if (s.includes("joke") || s.includes("चुटकुला")) {
      reply("Why did the computer get cold? It left its Windows open!");
    } else if (s.includes("name") || s.includes("नाम")) {
      reply("My name is JARVIS.");
    } else if (s.includes("help") || s.includes("मदद")) {
      reply("Try time, date, joke, or your name.");
    } else if (
      s.includes("hello") || s.includes("hey") ||
      s.includes("नमस्ते") || s.includes("हेलो")
    ) {
      reply("Hello! How can I help?");
    } else {
      reply("I know a few commands. Say help to see them.");
    }
  }

  if (Recognition) {
    rec = new Recognition();
    rec.continuous = true;
    rec.interimResults = false;

    rec.onstart = () => {
      if (!listening || speaking) {
        rec.abort();
        return;
      }
      $("status").textContent = "Listening...";
      $("orb").classList.add("live");
    };

    rec.onresult = e => {
      if (!listening || speaking) return;

      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          answer(e.results[i][0].transcript);
          break;
        }
      }
    };

    rec.onend = () => {
      active = false;
      $("orb").classList.remove("live");
      resume();
    };

    rec.onerror = e => {
      if (["not-allowed", "audio-capture",
           "service-not-allowed", "network"].includes(e.error)) {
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
    $("status").textContent = "Voice unavailable. Try Chrome.";
  }

  $("form").onsubmit = e => {
    e.preventDefault();
    if (speaking) return;
    answer($("input").value);
    $("input").value = "";
  };

  $("clear").onclick = () => $("chat").replaceChildren();

  log("Ready! Say hello or type help.", "JARVIS");
}

const PAGE = `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JARVIS Free</title>
<style>
*{box-sizing:border-box}
body{
  margin:0;padding:20px;min-height:100vh;
  background:radial-gradient(circle at top,#12344d,#050d19);
  color:#dff6ff;font-family:Arial,sans-serif;text-align:center
}
main{max-width:650px;margin:auto}
h1{color:#65e4ff;letter-spacing:8px;font-size:42px}
.orb{
  width:150px;height:150px;border-radius:50%;margin:30px auto;
  background:radial-gradient(circle,white,#00bfff,#003355);
  box-shadow:0 0 40px #00bfff
}
.live{animation:pulse 1s infinite alternate}
@keyframes pulse{
  to{box-shadow:0 0 75px #00dfff;transform:scale(1.05)}
}
button,input,select{
  font:inherit;padding:12px;border-radius:12px;
  border:1px solid #286181
}
button{background:#65e4ff;color:#052033;font-weight:bold;cursor:pointer}
input,select{background:#102438;color:white}
#chat{
  height:300px;overflow:auto;text-align:left;
  background:#102438;border-radius:16px;padding:14px;margin:15px 0
}
.message{
  background:#17354c;padding:12px;border-radius:12px;
  margin:8px 0;overflow-wrap:anywhere
}
.you{background:#293953}
form{display:flex;gap:8px}
#input{flex:1;min-width:0}
#status{color:#91b9ce}
@media(prefers-reduced-motion:reduce){.live{animation:none}}
</style>
</head>
<body>
<main>
<h1>JARVIS</h1>
<p>Free Voice Assistant</p>
<div class="orb" id="orb"></div>
<select id="lang" aria-label="Voice language">
  <option value="hi-IN">हिंदी</option>
  <option value="en-US">English</option>
</select>
<button id="mic">Start Listening</button>
<p id="status" role="status">Ready</p>
<div id="chat" role="log" aria-live="polite"></div>
<form id="form">
  <input id="input" placeholder="Ask JARVIS..." required>
  <button>Send</button>
</form>
<p><label><input type="checkbox" id="voice" checked> Spoken replies</label></p>
<button id="clear">Clear Chat</button>
</main>
<script>
(${jarvisApp.toString()})();
</script>
</body>
</html>`;

export default {
  async fetch() {
    return new Response(PAGE, {
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  }
};
