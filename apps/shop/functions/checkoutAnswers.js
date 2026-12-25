// The answers to the shop's own checkout questions (shared/checkoutQuestions.js): checked before an order is made, and
// the lines the order emails show. The questions are read here from settings/website; the page's copy is never trusted.
"use strict";

const { featureOn } = require("./shared/featureSwitches");
const { answerWords, checkAnswers, cleanQuestions, orderAnswers, questionsFor } = require("./shared/checkoutQuestions");

const escape = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** The order fields for a draft's answers: `{ answers }`, or nothing. Throws `question_answers` naming what to fix. */
function answersOf(draft, website, today) {
  const questions = featureOn(website, "questions") ? cleanQuestions(website?.checkoutQuestions) : [];
  if (!questions.length) return {};
  const ids = (Array.isArray(draft?.items) ? draft.items : []).map((item) => String(item?.id || ""));
  // Something to send or pick up always comes with a way to get it; pricing refuses the order when it doesn't.
  const asked = questionsFor(questions, ids, Boolean(draft?.fulfillmentSelection));
  const { answers, problems } = checkAnswers(asked, draft?.answers, today);
  if (Object.keys(problems).length) {
    throw Object.assign(new Error("Please answer the shop's questions, then try again."), { code: "question_answers", problems });
  }
  return answers.length ? { answers } : {};
}

/** The answers in an order email: each question with its answer. "" when nothing was asked. */
function answersHtml(order, { heading = "They told you", language = "en" } = {}) {
  const answers = orderAnswers(order);
  if (!answers.length) return "";
  return `<div style="margin-top:28px;padding:20px 24px;border:2px solid #111;"><h3 style="margin-top:0;font-size:13px;letter-spacing:.15em;text-transform:uppercase;">${escape(heading)}</h3>${
    answers.map((a) => `<p style="font-size:13px;margin:4px 0;line-height:1.6;">${escape(a.label)}<br><strong>${escape(answerWords(a, language)).replace(/\r?\n/g, "<br>")}</strong></p>`).join("")}</div>`;
}

module.exports = { answersOf, answersHtml };
