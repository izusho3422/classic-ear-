"use strict";

const RECORD_SECONDS = 10;
const TOKEN_KEY = "classic-ear-audd-token";
const HISTORY_KEY = "classic-ear-history";
const TEST_TOKEN = "test";

const $ = (id) => document.getElementById(id);
const listenArea = $("listenArea");
const recordButton = $("recordButton");
const recordButtonText = $("recordButtonText");
const statusText = $("statusText");
const countdown = $("countdown");
const audioFile = $("audioFile");
const resultPanel = $("resultPanel");
const messagePanel = $("messagePanel");
const historyList = $("historyList");
const emptyHistory = $("emptyHistory");
const tokenInput = $("tokenInput");
const tokenStatus = $("tokenStatus");

let mediaRecorder = null;
let mediaStream = null;
let recordedChunks = [];
let countdownTimer = null;
let stopTimer = null;
let busy = false;

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || TEST_TOKEN;
}

function refreshTokenStatus() {
  const saved = localStorage.getItem(TOKEN_KEY);
  tokenInput.value = saved || "";
  tokenStatus.textContent = saved
    ? "保存済みのトークンを使います。"
    : "現在は公開testトークンを使います（1日10回程度の制限があります）。";
}

function setBusy(value, label) {
  busy = value;
  recordButton.disabled = value;
  audioFile.disabled = value;
  listenArea.classList.toggle("active", value);
  if (label) recordButtonText.textContent = label;
}

function setStatus(text) {
  statusText.textContent = text;
}

function showMessage(html) {
  messagePanel.innerHTML = html;
  messagePanel.hidden = false;
}

function hideMessage() {
  messagePanel.hidden = true;
  messagePanel.innerHTML = "";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function renderHistory() {
  const history = loadHistory();
  emptyHistory.hidden = history.length > 0;
  historyList.innerHTML = history.map((item) => {
    const title = escapeHtml(item.title || "不明な曲");
    const artist = escapeHtml(item.artist || "不明なアーティスト");
    const date = item.recognizedAt ? new Date(item.recognizedAt) : null;
    const dateText = date && !Number.isNaN(date.getTime())
      ? date.toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
      : "";
    const link = item.songLink
      ? `<a href="${escapeHtml(item.songLink)}" target="_blank" rel="noopener">曲を開く</a>`
      : "";
    return `<article class="history-item"><div><strong>${title}</strong><span>${artist}</span>${link}</div><time>${escapeHtml(dateText)}</time></article>`;
  }).join("");
}

function saveHistory(item) {
  const history = [item, ...loadHistory()].slice(0, 30);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function normalizeResult(result) {
  if (!result) return null;
  return {
    title: result.title || "",
    artist: result.artist || "",
    album: result.album || "",
    releaseDate: result.release_date || "",
    songLink: result.song_link || "",
    spotifyUrl: result.spotify?.external_urls?.spotify || "",
    appleMusicUrl: result.apple_music?.url || "",
    recognizedAt: new Date().toISOString()
  };
}

function showResult(item) {
  hideMessage();
  $("resultTitle").textContent = item.title || "曲名不明";
  $("resultArtist").textContent = item.artist
    ? `作曲者・演奏者 / アーティスト：${item.artist}`
    : "作曲者・演奏者 / アーティスト：不明";
  $("resultAlbum").textContent = item.album || "—";
  $("resultRelease").textContent = item.releaseDate || "—";
  $("resultTime").textContent = new Date(item.recognizedAt).toLocaleString("ja-JP");

  const links = [];
  if (item.songLink) links.push(`<a href="${escapeHtml(item.songLink)}" target="_blank" rel="noopener">曲リンクを開く</a>`);
  if (item.spotifyUrl) links.push(`<a href="${escapeHtml(item.spotifyUrl)}" target="_blank" rel="noopener">Spotify</a>`);
  if (item.appleMusicUrl) links.push(`<a href="${escapeHtml(item.appleMusicUrl)}" target="_blank" rel="noopener">Apple Music</a>`);
  $("resultLinks").innerHTML = links.join("");
  resultPanel.hidden = false;
  resultPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function recognizeAudio(file, sourceLabel) {
  if (!file || file.size === 0) {
    showMessage("<strong>音声がありません。</strong><br>録音するか、音声ファイルを選択してください。");
    return;
  }

  setBusy(true, "解析中…");
  setStatus(`${sourceLabel}を解析しています…`);
  hideMessage();
  resultPanel.hidden = true;

  const form = new FormData();
  form.append("api_token", getToken());
  form.append("file", file, file.name || "recording.webm");
  form.append("return", "apple_music,spotify");

  try {
    const response = await fetch("https://api.audd.io/", {
      method: "POST",
      body: form
    });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data) {
      throw new Error(`APIエラー（HTTP ${response.status}）`);
    }
    if (data.status === "error") {
      const detail = data.error?.error_message || data.error?.error_code || "不明なエラー";
      throw new Error(`AudDエラー：${detail}`);
    }

    const item = normalizeResult(data.result);
    if (!item || (!item.title && !item.artist)) {
      setStatus("曲を特定できませんでした");
      showMessage("<strong>認識できませんでした。</strong><br>音楽の近くでもう少し長く聞かせるか、別の部分の音声ファイルで試してください。クラシック曲は録音・演奏によって特定できない場合があります。");
      return;
    }

    showResult(item);
    saveHistory(item);
    setStatus("認識できました");
  } catch (error) {
    console.error(error);
    setStatus("認識に失敗しました");
    showMessage(`<strong>認識に失敗しました。</strong><br>${escapeHtml(error.message || error)}<br>通信環境とAPIトークンを確認してください。公開testトークンは1日10回程度の制限があります。`);
  } finally {
    countdown.hidden = true;
    setBusy(false, "音楽を聞き取る");
  }
}

function stopStream() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }
  clearInterval(countdownTimer);
  clearTimeout(stopTimer);
  countdownTimer = null;
  stopTimer = null;
}

async function startRecording() {
  if (busy) return;
  hideMessage();
  resultPanel.hidden = true;

  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    showMessage("<strong>このブラウザではマイク録音を使えません。</strong><br>HTTPSまたはlocalhostで開くか、音声ファイルから認識してください。");
    return;
  }

  try {
    setBusy(true, "マイク準備中…");
    setStatus("マイクの許可を確認しています…");
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    recordedChunks = [];
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    mediaRecorder = new MediaRecorder(mediaStream, mimeType ? { mimeType } : undefined);

    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) recordedChunks.push(event.data);
    });
    mediaRecorder.addEventListener("stop", () => {
      const type = mediaRecorder.mimeType || "audio/webm";
      const extension = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
      const blob = new Blob(recordedChunks, { type });
      const file = new File([blob], `classic-ear-recording.${extension}`, { type });
      stopStream();
      recognizeAudio(file, "録音した音楽");
    }, { once: true });

    mediaRecorder.start(250);
    recordButtonText.textContent = "聞き取り中…";
    setStatus("音楽を聞き取っています。端末を音源に近づけてください。");

    let remaining = RECORD_SECONDS;
    countdown.hidden = false;
    countdown.textContent = `あと ${remaining} 秒`;
    countdownTimer = setInterval(() => {
      remaining -= 1;
      countdown.textContent = remaining > 0 ? `あと ${remaining} 秒` : "解析へ進みます…";
      if (remaining <= 0) clearInterval(countdownTimer);
    }, 1000);
    stopTimer = setTimeout(() => {
      if (mediaRecorder?.state === "recording") mediaRecorder.stop();
    }, RECORD_SECONDS * 1000);
  } catch (error) {
    console.error(error);
    stopStream();
    countdown.hidden = true;
    setBusy(false, "音楽を聞き取る");
    setStatus("マイクを使えませんでした");
    showMessage("<strong>マイクを使えませんでした。</strong><br>ブラウザのマイク許可を確認してください。マイク利用にはHTTPSまたはlocalhostが必要です。音声ファイルからも認識できます。");
  }
}

recordButton.addEventListener("click", startRecording);

audioFile.addEventListener("change", () => {
  const file = audioFile.files?.[0];
  if (file) recognizeAudio(file, `ファイル「${file.name}」`);
  audioFile.value = "";
});

$("saveTokenButton").addEventListener("click", () => {
  const value = tokenInput.value.trim();
  if (value) localStorage.setItem(TOKEN_KEY, value);
  else localStorage.removeItem(TOKEN_KEY);
  refreshTokenStatus();
  setStatus(value ? "APIトークンを保存しました" : "公開testトークンに戻しました");
});

$("clearHistoryButton").addEventListener("click", () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

refreshTokenStatus();
renderHistory();
