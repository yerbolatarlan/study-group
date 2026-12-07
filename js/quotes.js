/*
 * Rotating motivational quote for Study Group.
 *
 * Usage: put <div id="quote"></div> on the page and load this script.
 * A new quote appears every 30 seconds, or when the user clicks "Next".
 *
 * Attribution rule: only names we are confident about. Lines that are
 * widely misattributed online are left out or marked as proverbs.
 */
(function () {
  "use strict";

  var ROTATE_MS = 30000;

  var QUOTES = [
    { text: "Well begun is half done.", by: "Aristotle" },
    { text: "The beginning is the most important part of the work.", by: "Plato, The Republic" },
    { text: "Genius is one per cent inspiration and ninety-nine per cent perspiration.", by: "Thomas Edison" },
    { text: "We are what we repeatedly do. Excellence, then, is not an act but a habit.", by: "Will Durant, on Aristotle" },
    { text: "Fall seven times, stand up eight.", by: "Japanese proverb" },
    { text: "Little by little, one travels far.", by: "Spanish proverb" },
    { text: "A journey of a thousand miles begins with a single step.", by: "Laozi, Tao Te Ching" },
    { text: "Drop by drop, the bucket fills.", by: "Proverb" },
    { text: "Focus on this session. Only this one.", by: "" },
    { text: "Phone face down. Book face up.", by: "" },
    { text: "You don't have to feel like it. You just have to start.", by: "" },
    { text: "Twenty-five focused minutes beat two distracted hours.", by: "" },
    { text: "Your friends are studying too. Keep up.", by: "" }
  ];

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function init() {
    var root = document.getElementById("quote");
    if (!root) return;

    root.classList.add("quote");
    root.innerHTML =
      '<blockquote class="quote__body" aria-live="polite">' +
      '<p class="quote__text"></p><footer class="quote__by"></footer>' +
      "</blockquote>" +
      '<button type="button" class="quote__next" aria-label="Next quote">Next ↻</button>';

    var body = root.querySelector(".quote__body");
    var textEl = root.querySelector(".quote__text");
    var byEl = root.querySelector(".quote__by");
    var order = shuffle(QUOTES);
    var i = -1;
    var timer = null;

    function show() {
      i = (i + 1) % order.length;
      if (i === 0 && order.length > 1) {
        var lastShown = order[order.length - 1];
        order = shuffle(QUOTES);
        if (order[0] === lastShown) order.push(order.shift());
      }
      var q = order[i];
      body.classList.add("is-fading");
      setTimeout(function () {
        textEl.textContent = "“" + q.text + "”";
        byEl.textContent = q.by ? "— " + q.by : "";
        body.classList.remove("is-fading");
      }, 250);
    }

    function restart() {
      clearInterval(timer);
      timer = setInterval(show, ROTATE_MS);
    }

    root.querySelector(".quote__next").addEventListener("click", function () {
      show();
      restart();
    });

    show();
    restart();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
