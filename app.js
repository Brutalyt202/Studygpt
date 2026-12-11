

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

import { initializeApp } from
"https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
  signOut,
  reload
} from
"https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAPP6n6cjLFjLBufbg_pgy2A3bHnRP32AY",
  authDomain: "studygpt-aa0ac.firebaseapp.com",
  projectId: "studygpt-aa0ac",
  storageBucket: "studygpt-aa0ac.firebasestorage.app",
  messagingSenderId: "391703247120",
  appId: "1:391703247120:web:9e7d8db74c6f63b999cd95"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
let activeSessionId = null;
const API_URL =
  "https://studygpt-api.underdogesports2022.workers.dev";
const $ = id => document.getElementById(id);

function message(text) {
  $("authMessage").textContent = text;
}

function showScreen(screen) {
  ["loginScreen", "registerScreen", "verifyScreen"]
    .forEach(id => {
      $(id).hidden = id !== screen;
    });
}

$("showRegister").onclick = () => {
  message("");
  showScreen("registerScreen");
};

$("showLogin").onclick = () => {
  message("");
  showScreen("loginScreen");
};

// Student Registration

$("registerForm").onsubmit = async e => {
  e.preventDefault();

  const name = $("fullName").value.trim();
  const mobile = $("mobile").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;
  const confirm = $("confirmPassword").value;

  if (!/^[0-9]{10}$/.test(mobile)) {
    message("Enter a valid mobile number.");
    return;
  }

  if (password !== confirm) {
    message("Passwords do not match.");
    return;
  }

  const button = e.currentTarget.querySelector(
    'button[type="submit"]'
  );
  button.disabled = true;

  try {
    const result =
      await createUserWithEmailAndPassword(
        auth, email, password
      );

    await updateProfile(result.user, {
      displayName: name
    });

    await sendEmailVerification(result.user);

    showScreen("verifyScreen");
    message("Verification email sent. Check your inbox.");

  } catch (error) {
    message(error.message);
  } finally {
    button.disabled = false;
  }
};

// Student Login

$("loginForm").onsubmit = async e => {
  e.preventDefault();

  try {
    await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim(),
      $("loginPassword").value
    );
  } catch {
    message("Login failed. Check email and password.");
  }
};

// Forgot Password

$("forgotPassword").onclick = async () => {
  const email = $("loginEmail").value.trim();

  if (!email) {
    message("Enter your email address first.");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    message("If the account exists, check your email.");
  } catch {
    message("Unable to send reset email. Try again.");
  }
};

// Email Verification

$("resendVerification").onclick = async () => {
  try {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
      message("Verification email sent.");
    }
  } catch {
    message("Please wait before trying again.");
  }
};

$("checkVerification").onclick = async () => {
  try {
    if (!auth.currentUser) return;

    await reload(auth.currentUser);

    if (auth.currentUser.emailVerified) {
      await auth.currentUser.getIdToken(true);
      openDashboard(auth.currentUser);
    } else {
      message("Email is not verified yet.");
    }
  } catch {
    message("Unable to check verification.");
  }
};

// Student Dashboard

async function openDashboard(user) {
  activeSessionId = null;
  try {
    await saveStudentProfile(user);
  } catch (error) {
    message("Profile setup failed: " + error.message);
    return;
  }
  $("authScreen").hidden = true;
  $("studentApp").hidden = false;

  $("studentName").textContent =
    user.displayName || "Student";

  $("studentEmail").textContent = user.email;

  $("messages").replaceChildren();
  $("groupMessages").replaceChildren();

 loadDailyUsage();
  loadChatHistory();

  message("");
}

onAuthStateChanged(auth, user => {
  if (!user) {
    $("authScreen").hidden = false;
    $("studentApp").hidden = true;
    $("messages").replaceChildren();
    $("groupMessages").replaceChildren();
    showScreen("loginScreen");
  } else if (!user.emailVerified) {
    $("authScreen").hidden = false;
    $("studentApp").hidden = true;
    showScreen("verifyScreen");
  } else {
    openDashboard(user);
  }
});

// Logout

async function logout() {
  activeSessionId = null;
  try {
    await signOut(auth);
    $("loginPassword").value = "";
    $("registerPassword").value = "";
    $("confirmPassword").value = "";
    message("Logged out successfully.");
  } catch {
    message("Logout failed. Try again.");
  }
}

$("logoutButton").onclick = logout;
$("verifyLogout").onclick = logout;

// Navigation

document.querySelectorAll("nav button")
  .forEach(button => {
    button.onclick = () => {
      document.querySelectorAll("main section")
        .forEach(section => {
          section.hidden =
            section.id !== button.dataset.page;
        });

      document.querySelectorAll("nav button")
        .forEach(b => b.removeAttribute("aria-current"));

      button.setAttribute("aria-current", "page");
    };
  });

// AI Chat


$("ask").onsubmit = async e => {
  e.preventDefault();

  const user = auth.currentUser;
  const question = $("question").value.trim();

  if (!user || !user.emailVerified) {
    alert("Please login with a verified email.");
    return;
  }

  if (!question) return;

  const language =
    ["Gujarati", "ગુજરાતી", "gu"].includes($("lang").value)
      ? "Gujarati"
      : "English";

  const button = e.currentTarget.querySelector(
    'button[type="submit"]'
  ) || e.currentTarget.querySelector("button");

  if (button) button.disabled = true;

  addChatMessage("You", question);
  $("question").value = "";

  const loading = addChatMessage(
    "StudyGPT", "Thinking..."
  );

  try {
    const token = await user.getIdToken();

    const response = await fetch(
      API_URL + "/ask",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + token
        },
        body: JSON.stringify({
          question,
          language
        })
      }
    );

    const data = await response.json();

    if (auth.currentUser?.uid !== user.uid) {
      loading.remove();
      return;
    }

    loading.remove();

    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }

    addChatMessage("StudyGPT", data.answer);
    await saveChatHistory(
  user, question, data.answer, language
);

   updateDailyLimit(data.remaining);

  } catch (error) {
    loading.remove();

    if (auth.currentUser?.uid === user.uid) {
      addChatMessage("StudyGPT", error.message);
    }

 } finally {
  if (button) {
    button.disabled = $("question").disabled;
  }
}
};


// Study Groups

$("groupForm").onsubmit = e => {
  e.preventDefault();
  alert("Group chat integration is coming next.");
};

async function saveStudentProfile(user) {
  if (!user || !user.emailVerified) return;

  await user.getIdToken(true);

  const studentRef = doc(db, "students", user.uid);
  const existing = await getDoc(studentRef);

  if (existing.exists()) return;

  const mobile = prompt(
    "Enter your 10-digit mobile number for student records:"
  );

  if (!mobile || !/^[0-9]{10}$/.test(mobile.trim())) {
    throw new Error("Valid mobile number required.");
  }

  await setDoc(studentRef, {
    uid: user.uid,
    name: user.displayName || "Student",
    mobile: mobile.trim(),
    email: user.email,
    createdAt: serverTimestamp()
  });
}


function addChatMessage(sender, text) {
  const bubble = document.createElement("div");
  const isUser = sender === "You";

  bubble.style.padding = "14px";
  bubble.style.margin = "12px 0";
  bubble.style.borderRadius = "16px";
  bubble.style.background =
    isUser ? "#dcf8c6" : "#f1f5f9";

  bubble.style.color = "#111827";
  bubble.style.overflowWrap = "anywhere";
  bubble.style.maxWidth = "92%";

  if (isUser) {
    bubble.style.marginLeft = "auto";
    bubble.style.width = "fit-content";
  }

  const title = document.createElement("strong");
  title.textContent = sender;
  title.style.color = "#087f70";

  const content = document.createElement("div");
  content.style.lineHeight = "1.7";
  content.style.marginTop = "8px";
  content.style.whiteSpace = "pre-wrap";

  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);

  parts.forEach(part => {
    if (!isUser && part.startsWith("**")
        && part.endsWith("**")) {
      const bold = document.createElement("strong");
      bold.textContent = part.slice(2, -2);
      content.appendChild(bold);
    } else {
      content.appendChild(
        document.createTextNode(part)
      );
    }
  });

  
if (text === "Thinking...") {
  content.replaceChildren();

  const dots = document.createElement("div");
  dots.className = "typing-dots";
  dots.setAttribute("aria-label", "AI is thinking");

  for (let i = 0; i < 3; i++) {
    dots.appendChild(
      document.createElement("span")
    );
  }

  content.appendChild(dots);
}

bubble.append(title, content);


  if (!isUser && text !== "Thinking...") {
    const copy = document.createElement("button");

    copy.type = "button";
    copy.textContent = "📋 Copy Answer";
    copy.style.marginTop = "12px";
    copy.style.padding = "6px 12px";
    copy.style.border = "1px solid #cbd5e1";
    copy.style.borderRadius = "8px";
    copy.style.background = "#ffffff";
    copy.style.color = "#087f70";
    copy.style.cursor = "pointer";

    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = "✓ Copied";

        setTimeout(() => {
          copy.textContent = "📋 Copy Answer";
        }, 2000);
      } catch {
        copy.textContent = "Copy failed";
      }
    };

    bubble.appendChild(copy);
  }

  $("messages").appendChild(bubble);

  bubble.scrollIntoView({
    behavior: "smooth",
    block: "end"
  });

  return bubble;
}

async function loadDailyUsage() {
  const user = auth.currentUser;

  if (!user || !user.emailVerified) return;

  try {
    const token = await user.getIdToken();

    const response = await fetch(
      API_URL + "/usage",
      {
        headers: {
          "Authorization": "Bearer " + token
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Unable to load usage"
      );
    }

    if (auth.currentUser?.uid !== user.uid) return;

    updateDailyLimit(data.remaining);

  } catch (error) {
    console.error("Daily usage error:", error);

    if (auth.currentUser?.uid === user.uid) {
      $("quota").textContent =
        "Unable to load daily limit";
    }
  }
}

function updateDailyLimit(remaining) {
  remaining = Math.max(
    0, Math.min(10, Number(remaining))
  );

  const quota = $("quota");

  quota.textContent =
    "Remaining answers: " + remaining + "/10";

  let track = $("usageTrack");

  if (!track) {
    track = document.createElement("div");
    track.id = "usageTrack";
    track.className = "usage-track";

    const fill = document.createElement("div");
    fill.id = "usageFill";
    fill.className = "usage-fill";

    track.appendChild(fill);
    quota.after(track);
  }

  const fill = $("usageFill");

  fill.style.width = (remaining * 10) + "%";

  fill.style.background =
    remaining <= 2 ? "#dc2626" : "#128c7e";

  const button = $("ask").querySelector("button");

  if (button) {
    button.disabled = remaining === 0;
  }

  $("question").disabled = remaining === 0;

  $("question").placeholder =
    remaining === 0
      ? "Daily limit reached. Try tomorrow."
      : "Ask a question";
}


async function saveChatHistory(
  user, question, answer, language
) {
  if (!user || !user.emailVerified) return;

  if (auth.currentUser?.uid !== user.uid) return;

  try {

    if (!activeSessionId) {
      const sessionId = await createChatSession(
        user, question
      );

      if (auth.currentUser?.uid !== user.uid) return;

      activeSessionId = sessionId;
    }

    await addDoc(
      collection(
        db, "students", user.uid, "chats"
      ),
      {
        question,
        answer,
        language,
        sessionId: activeSessionId,
        createdAt: serverTimestamp()
      }
    );

  } catch (error) {
    console.error("Chat save failed:", error);
    alert("Answer received, but chat could not be saved.");
  }
}

  user, question, answer, language
) {
  if (!user || !user.emailVerified) return;

  try {
    await addDoc(
      collection(db, "students", user.uid, "chats"),
      {
        question,
        answer,
        language,
        createdAt: serverTimestamp()
      }
    );
  } catch (error) {
    console.error("Chat save failed:", error);
    alert("Answer received, but chat could not be saved.");
  }
}

async function loadChatHistory() {
  const user = auth.currentUser;

  if (!user || !user.emailVerified) return;

  try {
    const chatRef = collection(
      db, "students", user.uid, "chats"
    );

    const chatQuery = query(
      chatRef,
      orderBy("createdAt", "desc"),
      limit(50)
    );

    const snapshot = await getDocs(chatQuery);

    if (auth.currentUser?.uid !== user.uid) return;

    const history = snapshot.docs.reverse();

    const oldMessages = Array.from(
      $("messages").children
    );

    $("messages").replaceChildren();

    history.forEach(item => {
      const data = item.data();

      addChatMessage("You", data.question);
      addChatMessage("StudyGPT", data.answer);
    });

    $("messages").append(...oldMessages);

  } catch (error) {
    console.error("Chat history error:", error);
  }
}


$("toggleHistory").onclick = () => {
  const panel = $("chatHistoryPanel");
  panel.hidden = !panel.hidden;

  if (!panel.hidden) {
    loadChatSessions();
  }
};

$("newChatButton").onclick = () => {

  if (!auth.currentUser?.emailVerified) return;

  if ($("ask").querySelector("button")?.disabled
      && !$("question").disabled) {
    alert("Please wait for the AI response.");
    return;
  }

  activeSessionId = null;

  $("messages").replaceChildren();

  $("question").value = "";

  $("chatHistoryPanel").hidden = true;

  addChatMessage(
    "StudyGPT",
    "Welcome! How can I help you today?"
  );

  $("question").focus();
};

async function createChatSession(user, question) {

  if (!user || !user.emailVerified) {
    throw new Error("Login required");
  }

  const title = question.trim().slice(0, 100);

  const sessionRef = await addDoc(
    collection(
      db, "students", user.uid, "sessions"
    ),
    {
      title: title || "New Chat",
      createdAt: serverTimestamp()
    }
  );

  return sessionRef.id;
}

async function loadChatSessions() {
  const user = auth.currentUser;
  const list = $("chatSessionList");

  if (!user || !user.emailVerified) return;

  list.textContent = "Loading chats...";

  try {
    const snapshot = await getDocs(
      query(
        collection(
          db, "students", user.uid, "sessions"
        ),
        orderBy("createdAt", "desc"),
        limit(50)
      )
    );

    if (auth.currentUser?.uid !== user.uid) return;

    list.replaceChildren();

    if (snapshot.empty) {
      list.textContent = "No chats yet";
      return;
    }

    snapshot.forEach(item => {
      const data = item.data();

      const row = document.createElement("div");
      row.className = "chat-session";

      const title = document.createElement("span");
      title.className = "chat-session-title";
      title.textContent = data.title;

      row.appendChild(title);
      list.appendChild(row);
    });

  } catch (error) {
    console.error("Session loading error:", error);

    if (auth.currentUser?.uid === user.uid) {
      list.textContent = "Unable to load chats";
    }
  }
}
