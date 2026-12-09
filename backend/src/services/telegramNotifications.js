function cleanText(value, maxLength = 200) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

export async function notifyAdminTelegram(lines) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  const text = lines.map((line) => cleanText(line)).filter(Boolean).join("\n");
  if (!text) return;

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.error("Telegram notification failed", { status: response.status });
      return;
    }
    const result = await response.json();
    if (!result.ok) console.error("Telegram notification was rejected by the Bot API.");
  } catch (error) {
    console.error("Telegram notification failed", { name: error.name || "Error" });
  }
}
