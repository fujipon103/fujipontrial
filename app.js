import { db, auth } from "./firebase-config.js";
import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js";
import {
  signInAnonymously,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js";

// DOM要素
const loginScreen = document.getElementById("login-screen");
const chatScreen = document.getElementById("chat-screen");
const loginForm = document.getElementById("login-form");
const usernameInput = document.getElementById("username-input");
const messageForm = document.getElementById("message-form");
const messageInput = document.getElementById("message-input");
const messagesContainer = document.getElementById("messages-container");
const messagesEl = document.getElementById("messages");
const userDisplayName = document.getElementById("user-display-name");
const logoutBtn = document.getElementById("logout-btn");

let currentUser = null;
let displayName = "";
let unsubscribe = null;

// ログイン処理
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  displayName = usernameInput.value.trim();
  if (!displayName) return;

  try {
    await signInAnonymously(auth);
  } catch (error) {
    console.error("ログインエラー:", error);
    alert("ログインに失敗しました。ページを再読み込みしてください。");
  }
});

// 認証状態の監視
onAuthStateChanged(auth, (user) => {
  if (user && displayName) {
    currentUser = user;
    userDisplayName.textContent = displayName;
    loginScreen.classList.add("hidden");
    chatScreen.classList.remove("hidden");
    messageInput.focus();
    listenForMessages();
  }
});

// ログアウト
logoutBtn.addEventListener("click", async () => {
  if (unsubscribe) unsubscribe();
  await auth.signOut();
  currentUser = null;
  displayName = "";
  messagesEl.innerHTML = "";
  chatScreen.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  usernameInput.value = "";
  usernameInput.focus();
});

// メッセージ送信
messageForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text || !currentUser) return;

  messageInput.value = "";
  messageInput.focus();

  try {
    await addDoc(collection(db, "messages"), {
      text: text,
      uid: currentUser.uid,
      displayName: displayName,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("メッセージ送信エラー:", error);
  }
});

// リアルタイムでメッセージを受信
function listenForMessages() {
  const q = query(
    collection(db, "messages"),
    orderBy("createdAt", "asc"),
    limit(200)
  );

  unsubscribe = onSnapshot(q, (snapshot) => {
    messagesEl.innerHTML = "";

    snapshot.forEach((doc) => {
      const data = doc.data();
      const isSent = data.uid === currentUser.uid;
      const messageEl = createMessageElement(data, isSent);
      messagesEl.appendChild(messageEl);
    });

    // 最新メッセージまでスクロール
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });
}

// メッセージ要素を作成
function createMessageElement(data, isSent) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${isSent ? "sent" : "received"}`;

  if (!isSent) {
    const sender = document.createElement("div");
    sender.className = "message-sender";
    sender.textContent = data.displayName || "匿名";
    wrapper.appendChild(sender);
  }

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = data.text;
  wrapper.appendChild(bubble);

  if (data.createdAt) {
    const time = document.createElement("div");
    time.className = "message-time";
    const date = data.createdAt.toDate();
    time.textContent = date.toLocaleTimeString("ja-JP", {
      hour: "2-digit",
      minute: "2-digit",
    });
    wrapper.appendChild(time);
  }

  return wrapper;
}

// Enterキーで送信（Shift+Enterは改行）
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    messageForm.dispatchEvent(new Event("submit"));
  }
});
