export async function openEventStream(session, path, { signal, timeoutMs = 5000 } = {}) {
  const response = await session.stream(path, { signal });
  if (response.status !== 200) {
    const text = await response.text();
    throw new Error(`SSE ${path} returned ${response.status}: ${text.slice(0, 160)}`);
  }
  const contentType = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "text/event-stream") {
    await response.body?.cancel();
    throw new Error(`SSE ${path} returned content type ${contentType ?? "none"}`);
  }
  if (!response.body) throw new Error(`SSE ${path} has no response body`);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const events = [];
  let buffer = "";
  let eventName = "";
  let data = [];
  let ended = false;

  function finishEvent() {
    const event = data.length > 0 ? { event: eventName || "message", data: data.join("\n") } : null;
    eventName = "";
    data = [];
    if (event) events.push(event);
  }

  function parseLine(line) {
    if (line === "") {
      finishEvent();
      return;
    }
    if (line.startsWith(":")) return;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") eventName = value;
    else if (field === "data") data.push(value);
  }

  function parse(final = false) {
    while (buffer) {
      const match = buffer.match(/[\r\n]/);
      if (!match) break;
      const index = match.index;
      if (buffer[index] === "\r" && index === buffer.length - 1 && !final) break;
      const line = buffer.slice(0, index);
      const separatorLength = buffer[index] === "\r" && buffer[index + 1] === "\n" ? 2 : 1;
      buffer = buffer.slice(index + separatorLength);
      parseLine(line);
    }
    if (final) {
      if (buffer) parseLine(buffer);
      buffer = "";
      finishEvent();
    }
  }

  async function nextEvent() {
    if (events.length > 0) return events.shift();
    if (ended) return null;

    let timedOut = false;
    const cancel = () => reader.cancel().catch(() => {});
    const timeout = setTimeout(() => {
      timedOut = true;
      void cancel();
    }, timeoutMs);
    const onAbort = () => void cancel();
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) void cancel();

    try {
      while (events.length === 0) {
        const { done, value } = await reader.read();
        if (timedOut) throw new Error(`timed out waiting for an SSE event after ${timeoutMs} ms`);
        if (signal?.aborted) throw signal.reason ?? new DOMException("SSE read aborted", "AbortError");
        if (done) {
          ended = true;
          buffer += decoder.decode();
          parse(true);
          return events.shift() ?? null;
        }
        buffer += decoder.decode(value, { stream: true });
        parse();
      }
      return events.shift();
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  return { response, nextEvent };
}
