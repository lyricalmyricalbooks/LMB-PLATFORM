// What a shop's server may ask the model. The request is rebuilt from a short list of parts, so a shop's server can
// never reach for more than words and pictures: no tools, and no file addresses (a `fileData` part would let the
// platform's account read a file the shop has no right to).
export const MAX_OUTPUT_TOKENS = 8192;
export const MAX_REQUEST_CHARS = 200_000;
export const MAX_FILE_CHARS = 10_000_000;
const MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);

export class BadRequest extends Error {}

function parts(list) {
  if (!Array.isArray(list) || !list.length || list.length > 20) throw new BadRequest("The request needs words.");
  return list.map((part) => {
    if (typeof part?.text === "string") return { text: part.text };
    const data = part?.inlineData;
    if (data && MIME.has(data.mimeType) && typeof data.data === "string" && /^[A-Za-z0-9+/=]+$/.test(data.data)) {
      return { inlineData: { mimeType: data.mimeType, data: data.data } };
    }
    throw new BadRequest("Only words, photos and PDFs can be sent.");
  });
}

/** The request the model gets: { body, chars, files, pdfs }. Throws BadRequest. Pure. */
export function cleanRequest(request) {
  if (!request || typeof request !== "object") throw new BadRequest("The request is empty.");
  const { contents, systemInstruction, generationConfig = {} } = request;
  if (!Array.isArray(contents) || !contents.length || contents.length > 20) throw new BadRequest("The request needs words.");
  const body = {
    contents: contents.map((turn) => ({ role: turn?.role === "model" ? "model" : "user", parts: parts(turn?.parts) })),
    ...(systemInstruction ? { systemInstruction: { parts: parts(systemInstruction.parts) } } : {}),
  };
  const asked = Math.floor(Number(generationConfig.maxOutputTokens));
  const config = { maxOutputTokens: asked > 0 ? Math.min(asked, MAX_OUTPUT_TOKENS) : 2048 };
  const temperature = Number(generationConfig.temperature);
  if (Number.isFinite(temperature)) config.temperature = Math.max(0, Math.min(2, temperature));
  if (generationConfig.responseMimeType === "application/json") config.responseMimeType = "application/json";
  if (generationConfig.responseSchema && typeof generationConfig.responseSchema === "object") config.responseSchema = generationConfig.responseSchema;
  body.generationConfig = config;
  let chars = JSON.stringify(config).length;
  let files = 0;
  let fileChars = 0;
  let pdfs = 0;
  for (const turn of [...body.contents, ...(body.systemInstruction ? [body.systemInstruction] : [])]) {
    for (const part of turn.parts) {
      if (part.text !== undefined) chars += part.text.length;
      else { files += 1; fileChars += part.inlineData.data.length; if (part.inlineData.mimeType === "application/pdf") pdfs += 1; }
    }
  }
  if (chars > MAX_REQUEST_CHARS || fileChars > MAX_FILE_CHARS) throw new BadRequest("That's too much to read in one go. Send less at a time.");
  return { body, chars, files, pdfs };
}
