// StudentHelper front-end script. Loaded by index.html.
// Sends the conversation to /api/chat and shows the reply.

(function () {
  var log = document.getElementById("log");
  var form = document.getElementById("form");
  var input = document.getElementById("input");
  var sendBtn = document.getElementById("send");
  var statusEl = document.getElementById("status");
  var subject = "";
  var history = [];

  function addMessage(text, kind) {
    var div = document.createElement("div");
    div.className = "msg " + kind;
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  // Subject buttons
  document.getElementById("subjects").addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (!btn) return;
    subject = btn.getAttribute("data-subject");
    var all = document.querySelectorAll(".subjects button");
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle("active", all[i] === btn);
    }
    input.placeholder = "Ask a " + subject + " question...";
    input.focus();
  });

  // Sending a question
  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = "";

    addMessage(text, "user");
    var content = subject ? "[Subject: " + subject + "] " + text : text;
    history.push({ role: "user", content: content });

    sendBtn.disabled = true;
    statusEl.textContent = "● Thinking...";
    var thinking = addMessage("Thinking...", "bot");

    try {
      var res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });

      var data = {};
      try { data = await res.json(); } catch (err) {}

      if (!res.ok) {
        throw new Error(data.error || "Request failed (" + res.status + ")");
      }

      thinking.textContent = data.reply;
      history.push({ role: "assistant", content: data.reply });
      statusEl.textContent = "● Ready to help";
    } catch (err) {
      thinking.className = "msg error";
      thinking.textContent = "Sorry, something went wrong: " + err.message;
      history.pop(); // lets the student retry the same question
      statusEl.textContent = "● Something went wrong";
    } finally {
      sendBtn.disabled = false;
      log.scrollTop = log.scrollHeight;
      input.focus();
    }
  });
})();
