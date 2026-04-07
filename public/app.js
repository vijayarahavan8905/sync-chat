/* ===== DATA STORE ===== */
const MEETINGS_KEY = "syncchat_meetings";
const socket = typeof io !== 'undefined' ? io() : null;
let currentMeeting = null;
let currentUser = "";
let messages = [];
let reactions = {};
let replyingTo = null;
let threadViewMsg = null;
let typingTimeout = null;
let sidebarOpen = false;
let searchOpen = false;
let pinnedPanelOpen = false;
let emojiPickerOpen = false;

const EMOJI_CATEGORIES = [
  { name:"Smileys", icon:"😀", emojis:["😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","🥲","😋","😛","😜","🤪","😝","🤑","🤗","🤭","🤫","🤔","🤐","🤨","😐","😑","😶","😏","😒","🙄","😬","😌","😔","😪","🤤","😴","😷","🤒","🤕","🤢","🤮","🥵","🥶","🥴","😵","🤯","🤠","🥳","🥸","😎","🤓","🧐","😕","😟","🙁","☹️","😮","😯","😲","😳","🥺","🥹","😦","😧","😨","😰","😥","😢","😭","😱","😖","😣","😞","😓","😩","😫","🥱"] },
  { name:"Gestures", icon:"👋", emojis:["👋","🤚","🖐️","✋","🖖","👌","🤌","🤏","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","🖕","👇","☝️","👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🤝","🙏","💪","🦾","🦵","🦶","👂","👃"] },
  { name:"Hearts", icon:"❤️", emojis:["❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❤️‍🔥","❤️‍🩹","❣️","💕","💞","💓","💗","💖","💘","💝","💟","♥️","💋","👄","👅"] },
  { name:"Animals", icon:"🐶", emojis:["🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐻‍❄️","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🙈","🙉","🙊","🐒","🐔","🐧","🐦","🐤","🦆","🦅","🦉","🦇","🐺","🐗","🐴","🦄","🐝","🐛","🦋","🐌","🐞","🐜","🕷️"] },
  { name:"Food", icon:"🍕", emojis:["🍏","🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍒","🍑","🥭","🍍","🥥","🥝","🍅","🍆","🥑","🥦","🥬","🥒","🌶️","🌽","🥕","🍕","🍔","🍟","🌭","🍿","🥨","🍞","🧀","🥚","🍳","🥞"] },
  { name:"Objects", icon:"💡", emojis:["⌚","📱","💻","⌨️","🖥️","📷","🎥","📺","📻","🎙️","💡","🔦","💰","💵","💳","✉️","📧","📨","📩","📦","🔑","🗝️","🔨","🪓","⚙️","🧲","🪝"] },
  { name:"Symbols", icon:"✨", emojis:["✨","🌟","⭐","🔥","💥","💫","💦","💨","🌈","☀️","⛅","🌧️","❄️","⚡","💧","🌊","🎉","🎊","🎈","🎁","🏆","🥇","🥈","🥉","⚽","🏀","🎮","🕹️","🎲","🎯"] }
];

/* ===== MEETINGS STORAGE ===== */
function getMeetings() { try { return JSON.parse(localStorage.getItem(MEETINGS_KEY)||"[]"); } catch { return []; } }
function saveMeetings(m) { localStorage.setItem(MEETINGS_KEY, JSON.stringify(m)); }
function findMeetingByCode(code) { return getMeetings().find(m => m.id === code); }

function generateCode() {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 9; i++) { if (i===3||i===6) code+="-"; code += c[Math.floor(Math.random()*c.length)]; }
  return code;
}

/* ===== PASSWORD VALIDATION ===== */
function validateCreatePassword() {
  const pw = document.getElementById("createPassword").value;
  const rulesDiv = document.getElementById("passwordRules");
  rulesDiv.style.display = pw.length > 0 ? "block" : "none";

  const checks = [
    { id:"rule-len", met: pw.length >= 5 },
    { id:"rule-upper", met: /[A-Z]/.test(pw) },
    { id:"rule-special", met: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pw) },
    { id:"rule-num", met: /[0-9]/.test(pw) }
  ];

  let allMet = true;
  checks.forEach(c => {
    const el = document.getElementById(c.id);
    el.classList.toggle("met", c.met);
    el.querySelector(".rule-icon").textContent = c.met ? "✓" : "✗";
    if (!c.met) allMet = false;
  });

  const name = document.getElementById("createName").value.trim();
  const room = document.getElementById("createRoom").value.trim();
  document.getElementById("createBtn").disabled = !(allMet && name && room);
}

/* ===== MODAL CONTROLS ===== */
function showCreateModal() { document.getElementById("createModal").classList.add("active"); }
function closeCreateModal(e) { if(!e||e.target===e.currentTarget) { document.getElementById("createModal").classList.remove("active"); resetCreateForm(); } }
function showJoinModal() { document.getElementById("joinModal").classList.add("active"); checkUrlJoin(); }
function closeJoinModal(e) { if(!e||e.target===e.currentTarget) { document.getElementById("joinModal").classList.remove("active"); resetJoinForm(); } }

function resetCreateForm() {
  document.getElementById("createName").value=""; document.getElementById("createRoom").value="";
  document.getElementById("createPassword").value=""; document.getElementById("passwordRules").style.display="none";
  document.getElementById("createBtn").disabled=true;
  document.getElementById("createStep1").style.display="block"; document.getElementById("createStep2").style.display="none";
}
function resetJoinForm() {
  document.getElementById("joinName").value=""; document.getElementById("joinCode").value="";
  document.getElementById("joinPassword").value=""; document.getElementById("joinError").style.display="none";
}

function togglePw(id, btn) {
  const inp = document.getElementById(id);
  inp.type = inp.type==="password" ? "text" : "password";
  btn.textContent = inp.type==="password" ? "👁" : "🙈";
}

/* ===== CREATE MEETING ===== */
function createMeeting() {
  const name = document.getElementById("createName").value.trim();
  const room = document.getElementById("createRoom").value.trim();
  const pw = document.getElementById("createPassword").value;
  const meeting = { id: generateCode(), roomName: room, password: pw, createdAt: Date.now(), host: name };
  
  if (socket) {
    socket.emit("create_meeting", meeting);
  } else {
    // Local fallback
    const meetings = getMeetings(); meetings.push(meeting); saveMeetings(meetings);
  }

  document.getElementById("createdCode").textContent = meeting.id;
  document.getElementById("shareLink").value = location.origin + location.pathname + "?join=" + meeting.id;
  document.getElementById("createStep1").style.display = "none";
  document.getElementById("createStep2").style.display = "block";
  currentMeeting = meeting; currentUser = name;
}

function copyLink() {
  const inp = document.getElementById("shareLink");
  navigator.clipboard.writeText(inp.value);
  const btn = document.getElementById("copyBtn"); btn.textContent = "✓";
  setTimeout(() => btn.textContent = "📋", 2000);
}
function copySidebarLink() {
  navigator.clipboard.writeText(location.origin + location.pathname + "?join=" + currentMeeting.id);
  const btn = document.getElementById("sidebarCopyBtn"); btn.textContent = "✓ Copied!";
  setTimeout(() => btn.textContent = "📋 Copy Invite Link", 2000);
}

function joinCreatedMeeting() {
  closeCreateModal();
  enterChatRoom();
}

/* ===== JOIN MEETING ===== */
function joinMeeting() {
  const name = document.getElementById("joinName").value.trim();
  const code = document.getElementById("joinCode").value.trim().toUpperCase();
  const pw = document.getElementById("joinPassword").value;
  const err = document.getElementById("joinError");

  if (!name||!code||!pw) { err.textContent="All fields are required."; err.style.display="block"; return; }

  if (socket) {
    socket.emit("validate_meeting", { id: code, password: pw }, (response) => {
      if (response.success) {
        currentMeeting = response.meeting;
        currentUser = name;
        closeJoinModal();
        enterChatRoom();
      } else {
        err.textContent = response.message;
        err.style.display = "block";
      }
    });
  } else {
    const meeting = findMeetingByCode(code);
    if (!meeting) { err.textContent="Meeting not found. Check the code."; err.style.display="block"; return; }
    if (meeting.password !== pw) { err.textContent="Incorrect password."; err.style.display="block"; return; }

    currentMeeting = meeting; currentUser = name;
    closeJoinModal();
    enterChatRoom();
  }
}

/* ===== URL JOIN ===== */
function checkUrlJoin() {
  const params = new URLSearchParams(location.search);
  const code = params.get("join");
  if (code) {
    document.getElementById("joinCode").value = code.toUpperCase();
    history.replaceState({}, "", location.pathname);
  }
}

/* ===== ENTER CHAT ROOM ===== */
function enterChatRoom() {
  document.getElementById("landingPage").style.display = "none";
  document.getElementById("chatRoom").style.display = "flex";
  document.getElementById("chatRoomName").textContent = currentMeeting.roomName;
  document.getElementById("chatRoomCode").textContent = currentMeeting.id;
  document.getElementById("sidebarRoomName").textContent = currentMeeting.roomName;
  document.getElementById("sidebarCode").textContent = currentMeeting.id;

  messages = [];
  reactions = {};
  
  if (socket) {
    socket.emit("join_room", { room: currentMeeting.id, username: currentUser });
  }

  renderMessages();
  renderParticipants([]); // Initially empty, wait for sync
  document.getElementById("messageInput").focus();
}

// Global socket listeners
if (socket) {
  socket.on("load_history", (history) => {
    messages = history;
    renderMessages();
    scrollToBottom();
  });

  socket.on("update_participants", (users) => {
    renderParticipants(users);
  });

  socket.on("sync_reactions", (data) => {
    reactions = data;
    renderMessages();
  });

  socket.on("receive_message", (data) => {
    if (!messages.find(m => m.id === data.id)) {
      messages.push(data);
      renderMessages(data.id);
      scrollToBottom();
    }
  });
}

function leaveMeeting() {
  document.getElementById("chatRoom").style.display = "none";
  document.getElementById("landingPage").style.display = "block";
  currentMeeting = null; currentUser = "";
  closeSidebar(); closeSearch(); closeThread();
  replyingTo = null; updateReplyBar();
}

/* ===== SEND MESSAGE ===== */
function sendMessage() {
  const inp = document.getElementById("messageInput");
  const text = inp.value.trim();
  if (!text) return;

  const msg = {
    id: crypto.randomUUID(),
    sender: currentUser,
    text: text,
    timestamp: Date.now(),
    room: currentMeeting.id,
    replyTo: replyingTo?.id || threadViewMsg?.id || undefined,
    pinned: false
  };

  if (socket) {
    socket.emit("send_message", msg);
  } else {
    // Fallback for local testing
    messages.push(msg);
    renderMessages(msg.id);
    scrollToBottom();
  }

  inp.value = "";
  replyingTo = null; updateReplyBar();
  hideTyping();
  updateSendBtn();
  
  // Trigger shockwave on send
  const sendBtn = document.getElementById("sendBtn");
  sendBtn.classList.add("shockwave-active");
  setTimeout(() => sendBtn.classList.remove("shockwave-active"), 600);
}

function handleTyping() {
  updateSendBtn();
  const inp = document.getElementById("messageInput");
  if (inp.value.trim()) {
    showTyping();
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(hideTyping, 1500);
  } else { hideTyping(); }
}

function updateSendBtn() {
  const btn = document.getElementById("sendBtn");
  btn.disabled = !document.getElementById("messageInput").value.trim();
}
function showTyping() { document.getElementById("typingIndicator").style.display = "block"; }
function hideTyping() { document.getElementById("typingIndicator").style.display = "none"; }
function scrollToBottom() { 
  const list = document.getElementById("messagesList");
  if (list.lastElementChild) {
    list.lastElementChild.scrollIntoView({ behavior: "smooth", block: "end" });
  }
}
function insertEmoji(e) { const inp = document.getElementById("messageInput"); inp.value += e; inp.focus(); updateSendBtn(); }

/* ===== RENDER MESSAGES ===== */
function renderMessages(newMsgId = null) {
  const list = document.getElementById("messagesList");
  const query = document.getElementById("searchInput")?.value?.toLowerCase() || "";
  const displayMsgs = query ? messages.filter(m => m.text.toLowerCase().includes(query) || m.sender.toLowerCase().includes(query)) : messages.filter(m => !m.replyTo || m.sender==="System");

  list.innerHTML = displayMsgs.map(msg => renderSingleMessage(msg, query, msg.id === newMsgId)).join("");
  updatePinnedBanner();
  if (!query) setTimeout(scrollToBottom, 50);
}

function renderSingleMessage(msg, query="", isNew = false) {
  if (msg.sender === "System") {
    return `<div class="msg msg-system fade-in"><div class="msg-bubble glass-elevated">✨ ${esc(msg.text)}</div></div>`;
  }
  const isMe = msg.sender === currentUser;
  const cls = isMe ? "msg-sent" : "msg-received";
  const avatarIdx = msg.sender.charCodeAt(0) % 4;
  const replies = messages.filter(m => m.replyTo === msg.id);
  const repliedMsg = msg.replyTo ? messages.find(m => m.id === msg.replyTo) : null;
  const highlighted = query && msg.text.toLowerCase().includes(query);
  const msgReactions = reactions[msg.id] || [];
  const reactionHtml = renderReactions(msg.id, msgReactions);

  let replyRef = "";
  if (repliedMsg) {
    replyRef = `<div class="msg-reply-ref" onclick="scrollToMsg('${repliedMsg.id}')">↩ <span class="ref-text">${esc(repliedMsg.sender)}: ${esc(repliedMsg.text)}</span></div>`;
  }

  let pinLabel = msg.pinned ? `<div class="pin-label">📌 Pinned</div>` : "";
  let threadLink = "";
  if (replies.length > 0 && !query) {
    threadLink = `<span class="msg-thread-link" onclick="openThread('${msg.id}')">💬 ${replies.length} ${replies.length===1?"reply":"replies"}</span>`;
  }

  const avatar = `<div class="msg-avatar"><div class="avatar avatar-${avatarIdx}">${msg.sender[0].toUpperCase()}</div></div>`;
  const senderLabel = `<div class="msg-sender">${isMe ? "You" : esc(msg.sender)}</div>`;

  const entranceClass = isNew ? "magnetic-in" : "";
  const neonClass = isNew && !isMe ? "neon-pulse-active" : "";

  return `
    <div class="msg ${cls} ${entranceClass} fade-in" id="msg-${msg.id}" onclick="triggerPop('${msg.id}')">
      ${isMe ? "" : avatar}
      <div class="msg-content">
        ${senderLabel}
        ${replyRef}
        <div class="msg-bubble ${msg.pinned?"msg-pinned":""} ${highlighted?"msg-search-highlight":""} ${neonClass}">
          <div class="msg-actions glass-elevated">
            <button class="msg-action-btn" onclick="setReply('${msg.id}')" title="Reply">↩</button>
            <button class="msg-action-btn" onclick="togglePinMsg('${msg.id}')" title="${msg.pinned?"Unpin":"Pin"}">${msg.pinned?"📌":"📍"}</button>
            <button class="msg-action-btn" onclick="addReaction('${msg.id}','❤️')">❤️</button>
            <button class="msg-action-btn" onclick="addReaction('${msg.id}','👍')">👍</button>
          </div>
          ${pinLabel}
          <div class="msg-text">${formatMessageText(msg.text)}</div>
        </div>
        ${reactionHtml}
        <div class="msg-meta">
          <span class="msg-time">${formatTime(msg.timestamp)}</span>
          ${threadLink}
        </div>
      </div>
    </div>`;
}

function renderReactions(msgId, arr) {
  if (!arr.length) return "";
  const counts = {};
  arr.forEach(e => counts[e] = (counts[e]||0)+1);
  return `<div class="msg-reactions">${Object.entries(counts).map(([emoji,count]) =>
    `<span class="reaction-pill glass-elevated hover-glow" onclick="addReaction('${msgId}','${emoji}')">${emoji}${count>1?`<span class="reaction-count">${count}</span>`:""}</span>`
  ).join("")}</div>`;
}

/* ===== MESSAGE ACTIONS ===== */
function addReaction(msgId, emoji) {
  if (socket) {
    socket.emit("add_reaction", { msgId, emoji, room: currentMeeting.id });
  } else {
    // Fallback
    if (!reactions[msgId]) reactions[msgId] = [];
    reactions[msgId].push(emoji);
    renderMessages();
  }
}

function togglePinMsg(msgId) {
  const msg = messages.find(m => m.id === msgId);
  if (msg) { msg.pinned = !msg.pinned; renderMessages(); }
}

function setReply(msgId) {
  const msg = messages.find(m => m.id === msgId);
  if (msg) { replyingTo = msg; updateReplyBar(); document.getElementById("messageInput").focus(); }
}
function cancelReply() { replyingTo = null; updateReplyBar(); }
function updateReplyBar() {
  const bar = document.getElementById("replyBar");
  if (replyingTo) {
    bar.style.display = "flex";
    document.getElementById("replyToName").textContent = replyingTo.sender;
    document.getElementById("replyToText").textContent = replyingTo.text;
  } else { bar.style.display = "none"; }
}

function scrollToMsg(id) {
  const el = document.getElementById("msg-" + id);
  if (el) el.scrollIntoView({ behavior:"smooth", block:"center" });
}

/* ===== THREADS ===== */
function openThread(msgId) {
  const msg = messages.find(m => m.id === msgId);
  if (!msg) return;
  threadViewMsg = msg;
  const panel = document.getElementById("threadPanel");
  panel.style.display = "flex";
  document.getElementById("threadOriginal").innerHTML = `<div class="t-sender">${esc(msg.sender)}</div><div class="t-text">${esc(msg.text)}</div>`;
  renderThreadReplies();
}
function closeThread() {
  document.getElementById("threadPanel").style.display = "none";
  threadViewMsg = null;
}
function renderThreadReplies() {
  if (!threadViewMsg) return;
  const replies = messages.filter(m => m.replyTo === threadViewMsg.id);
  document.getElementById("threadReplyCount").textContent = replies.length;
  document.getElementById("threadReplies").innerHTML = replies.map(r =>
    `<div class="thread-reply fade-in"><span class="t-sender">${esc(r.sender)}</span><span class="t-time">${formatTime(r.timestamp)}</span><div class="t-text">${esc(r.text)}</div></div>`
  ).join("");
}

/* ===== SEARCH ===== */
function toggleSearch() {
  searchOpen = !searchOpen;
  const bar = document.getElementById("searchBar");
  const toggle = document.getElementById("searchToggle");
  bar.style.display = searchOpen ? "flex" : "none";
  toggle.style.background = searchOpen ? "rgba(0,212,255,0.15)" : "";
  toggle.style.color = searchOpen ? "var(--primary)" : "";
  if (searchOpen) document.getElementById("searchInput").focus();
  else { document.getElementById("searchInput").value = ""; renderMessages(); }
}
function closeSearch() { searchOpen = false; document.getElementById("searchBar").style.display = "none"; document.getElementById("searchInput").value = ""; renderMessages(); }
function searchMessages() {
  const q = document.getElementById("searchInput").value.toLowerCase();
  const count = q ? messages.filter(m => m.sender!=="System" && (m.text.toLowerCase().includes(q)||m.sender.toLowerCase().includes(q))).length : 0;
  document.getElementById("searchCount").textContent = q ? count + " found" : "";
  renderMessages();
}

/* ===== PINNED ===== */
function updatePinnedBanner() {
  const pinned = messages.filter(m => m.pinned);
  const banner = document.getElementById("pinnedBanner");
  const sidebarSec = document.getElementById("sidebarPinned");
  if (pinned.length > 0) {
    banner.style.display = "flex";
    document.getElementById("pinnedCount").textContent = pinned.length;
    sidebarSec.style.display = "block";
    document.getElementById("sidebarPinnedCount").textContent = pinned.length;
    document.getElementById("sidebarPinnedList").innerHTML = pinned.map(p =>
      `<div class="pinned-item glass hover-glow" onclick="scrollToMsg('${p.id}')"><div class="pinned-sender">${esc(p.sender)}</div><div class="pinned-text">${esc(p.text)}</div></div>`
    ).join("");
  } else {
    banner.style.display = "none"; sidebarSec.style.display = "none";
  }
}
function togglePinnedPanel() {
  pinnedPanelOpen = !pinnedPanelOpen;
  document.getElementById("pinnedPanel").style.display = pinnedPanelOpen ? "block" : "none";
  document.getElementById("pinnedChevron").classList.toggle("open", pinnedPanelOpen);
  if (pinnedPanelOpen) {
    const pinned = messages.filter(m => m.pinned);
    document.getElementById("pinnedList").innerHTML = pinned.map(p =>
      `<div class="pinned-item glass hover-glow" onclick="scrollToMsg('${p.id}')""><div class="pinned-sender">${esc(p.sender)}</div><div class="pinned-text">${esc(p.text)}</div></div>`
    ).join("");
  }
}
function toggleSidebarPinned() {
  const list = document.getElementById("sidebarPinnedList");
  const chev = document.getElementById("sidebarPinnedChevron");
  const show = list.style.display === "none";
  list.style.display = show ? "block" : "none";
  chev.classList.toggle("open", show);
}

/* ===== SIDEBAR ===== */
function toggleSidebar() {
  sidebarOpen = !sidebarOpen;
  document.getElementById("sidebar").classList.toggle("open", sidebarOpen);
  document.getElementById("sidebarOverlay").style.display = sidebarOpen ? "block" : "none";
}
function closeSidebar() {
  sidebarOpen = false;
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").style.display = "none";
}

function renderParticipants(users) {
  const participants = users.length > 0 ? users : [{ id: "me", name: currentUser }];
  document.getElementById("participantCount").textContent = participants.length;
  document.getElementById("onlineCount").textContent = participants.length + " online";
  document.getElementById("onlineBadge").setAttribute("data-count", participants.length);
  document.getElementById("participantList").innerHTML = participants.map((p, i) => {
    const isHost = currentMeeting && p.name === currentMeeting.host;
    const isMe = p.name === currentUser;
    return `<div class="participant-item hover-glow">
      <div class="avatar avatar-${p.name.charCodeAt(0)%4}">${p.name[0].toUpperCase()}</div>
      <div class="participant-info">
        <div class="participant-name">${esc(p.name)} ${isMe?"(You)":""}</div>
        <div class="participant-status"><span class="status-dot"></span> Online</div>
      </div>
      ${isHost ? '<span class="host-badge badge-gradient badge-sm">Host</span>' : ''}
    </div>`;
  }).join("");
}

/* ===== EMOJI PICKER ===== */
function toggleEmojiPicker() {
  emojiPickerOpen = !emojiPickerOpen;
  document.getElementById("emojiPicker").style.display = emojiPickerOpen ? "block" : "none";
  if (emojiPickerOpen) renderEmojiPicker(0);
}

function renderEmojiPicker(catIdx) {
  const tabs = document.getElementById("emojiTabs");
  tabs.innerHTML = EMOJI_CATEGORIES.map((c,i) =>
    `<button class="emoji-tab ${i===catIdx?"active":""}" onclick="renderEmojiPicker(${i})">${c.icon}</button>`
  ).join("");
  document.getElementById("emojiCategoryLabel").textContent = EMOJI_CATEGORIES[catIdx].name;
  document.getElementById("emojiGrid").innerHTML = EMOJI_CATEGORIES[catIdx].emojis.map(e =>
    `<button class="emoji-btn" onclick="pickEmoji('${e}')">${e}</button>`
  ).join("");
}

function pickEmoji(e) {
  insertEmoji(e);
  emojiPickerOpen = false;
  document.getElementById("emojiPicker").style.display = "none";
}

// Close emoji picker on outside click
document.addEventListener("click", (e) => {
  if (emojiPickerOpen && !e.target.closest("#emojiPicker") && !e.target.closest("#emojiToggle")) {
    emojiPickerOpen = false;
    document.getElementById("emojiPicker").style.display = "none";
  }
});

/* ===== PARTICLE BACKGROUND ===== */
function initParticles() {
  const canvas = document.getElementById("particleCanvas");
  const ctx = canvas.getContext("2d");
  let mouseX = -1000, mouseY = -1000;
  const particles = [];

  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", e => { mouseX = e.clientX; mouseY = e.clientY; });

  for (let i = 0; i < 70; i++) {
    particles.push({
      x: Math.random()*canvas.width, y: Math.random()*canvas.height,
      vx: (Math.random()-0.5)*0.4, vy: (Math.random()-0.5)*0.4,
      size: Math.random()*2.5+0.5, opacity: Math.random()*0.5+0.15,
      hue: Math.random()>0.7 ? 270 : 187, pulse: 0, pulseSpeed: Math.random()*0.02+0.01
    });
  }

  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const grad = ctx.createRadialGradient(canvas.width/2,canvas.height/2,0,canvas.width/2,canvas.height/2,canvas.width*0.6);
    grad.addColorStop(0,"hsla(187,100%,50%,0.03)"); grad.addColorStop(0.5,"hsla(270,60%,55%,0.02)"); grad.addColorStop(1,"transparent");
    ctx.fillStyle = grad; ctx.fillRect(0,0,canvas.width,canvas.height);

    particles.forEach(p => {
      const dx=p.x-mouseX, dy=p.y-mouseY, dist=Math.sqrt(dx*dx+dy*dy);
      if(dist<150){const f=(150-dist)/150*0.5;p.vx+=(dx/dist)*f;p.vy+=(dy/dist)*f;}
      p.vx*=0.99;p.vy*=0.99;p.x+=p.vx;p.y+=p.vy;p.pulse+=p.pulseSpeed;
      if(p.x<0)p.x=canvas.width;if(p.x>canvas.width)p.x=0;if(p.y<0)p.y=canvas.height;if(p.y>canvas.height)p.y=0;
      const po=p.opacity+Math.sin(p.pulse)*0.15, ps=p.size+Math.sin(p.pulse)*0.5;
      ctx.beginPath();ctx.arc(p.x,p.y,ps*3,0,Math.PI*2);ctx.fillStyle=`hsla(${p.hue},100%,50%,${po*0.15})`;ctx.fill();
      ctx.beginPath();ctx.arc(p.x,p.y,ps,0,Math.PI*2);ctx.fillStyle=`hsla(${p.hue},100%,60%,${po})`;ctx.fill();
    });

    for(let i=0;i<particles.length;i++){for(let j=i+1;j<particles.length;j++){
      const dx=particles[i].x-particles[j].x,dy=particles[i].y-particles[j].y,d=Math.sqrt(dx*dx+dy*dy);
      if(d<130){const a=0.1*(1-d/130);ctx.beginPath();ctx.moveTo(particles[i].x,particles[i].y);ctx.lineTo(particles[j].x,particles[j].y);
      ctx.strokeStyle=`hsla(${particles[i].hue},100%,50%,${a})`;ctx.lineWidth=0.5;ctx.stroke();}
    }}
    requestAnimationFrame(draw);
  }
  draw();
}

/* ===== HELPERS ===== */
function formatTime(ts) { return new Date(ts).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}); }
function esc(s) { const d=document.createElement("div"); d.textContent=s; return d.innerHTML; }

function formatMessageText(text) {
  let formatted = esc(text);
  
  // Crazy Keywords
  const crazyKeywords = {
    "wow": `<span class="gradient-text" style="font-weight:bold; animation:bounce 1s infinite">WOW</span>`,
    "crazy": `<span class="gradient-text" style="font-weight:bold; font-style:italic">CRAZY</span>`,
    "fire": `🔥 <span style="color:#ff4500; font-weight:bold">FIRE</span> 🔥`,
    "magic": `✨ <span class="gradient-text">MAGIC</span> ✨`
  };
  
  Object.keys(crazyKeywords).forEach(kw => {
    const reg = new RegExp(`\\b${kw}\\b`, 'gi');
    formatted = formatted.replace(reg, crazyKeywords[kw]);
  });

  // Bold: **text** or __text__
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/__(.*?)__/g, '<strong>$1</strong>');
  
  // Italic: *text* or _text_
  formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
  formatted = formatted.replace(/_(.*?)_/g, '<em>$1</em>');
  
  // Links
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  formatted = formatted.replace(urlRegex, '<a href="$1" target="_blank" rel="noopener noreferrer" class="msg-link">$1</a>');
  
  // Newlines
  formatted = formatted.replace(/\n/g, '<br>');
  
  return formatted;
}

function triggerPop(id) {
  const el = document.getElementById("msg-" + id);
  if (!el) return;
  el.classList.add("pop-active");
  setTimeout(() => el.classList.remove("pop-active"), 200);
}

/* ===== INIT ===== */
document.addEventListener("DOMContentLoaded", () => {
  initParticles();
  checkUrlJoin();

  // Listen for input changes on create form
  ["createName","createRoom","createPassword"].forEach(id => {
    document.getElementById(id).addEventListener("input", validateCreatePassword);
  });
});

// Auto-check URL on load
(function() {
  const params = new URLSearchParams(location.search);
  if (params.get("join")) { setTimeout(showJoinModal, 500); }
})();
