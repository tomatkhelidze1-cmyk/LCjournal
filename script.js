import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  deleteDoc,
  doc,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDWni2GOjB5uUvyC2i-hhtSDdNc0eLb8Ng",
  authDomain: "journal-a6f6b.firebaseapp.com",
  projectId: "journal-a6f6b",
  storageBucket: "journal-a6f6b.firebasestorage.app",
  messagingSenderId: "99171993769",
  appId: "1:99171993769:web:705d841e66487cbd8801b8",
  measurementId: "G-4M7SPTE011"
};

const IMGBB_API_KEY = "3a22a7e72f92a5ed7f2efc27149dbfd4";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Persist session
setPersistence(auth, browserLocalPersistence);

let trades = [];
let displayDate = new Date();
let activeFilterDate = null; // Store active calendar filter date

const monthNames = [
  "იანვარი",
  "თებერვალი",
  "მარტი",
  "აპრილი",
  "მაისი",
  "ივნისი",
  "ივლისი",
  "აგვისტო",
  "სექტემბერი",
  "ოქტომბერი",
  "ნოემბერი",
  "დეკემბერი",
];
let unsubscribeRealtime = null;
let isLoginMode = true;

// Auth DOM Elements
const authScreen = document.getElementById("authScreen");
const appScreen = document.getElementById("appScreen");
const authForm = document.getElementById("authForm");
const toggleAuthMode = document.getElementById("toggleAuthMode");
const authTitle = document.getElementById("authTitle");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authErrorMsg = document.getElementById("authErrorMsg");
const nameGroup = document.getElementById("nameGroup");
const authNameInput = document.getElementById("authName");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const authPasswordInput = document.getElementById("authPassword");

// Toggle password visibility
togglePasswordBtn.addEventListener("click", () => {
  const type =
    authPasswordInput.getAttribute("type") === "password"
      ? "text"
      : "password";
  authPasswordInput.setAttribute("type", type);
  togglePasswordBtn.classList.toggle("fa-eye");
  togglePasswordBtn.classList.toggle("fa-eye-slash");
});

// Toggle Auth mode (Login/Register)
toggleAuthMode.addEventListener("click", () => {
  isLoginMode = !isLoginMode;
  authTitle.textContent = isLoginMode ? "სისტემაში შესვლა" : "რეგისტრაცია";
  authSubmitBtn.textContent = isLoginMode ? "შესვლა" : "რეგისტრაცია";
  toggleAuthMode.textContent = isLoginMode
    ? "არ გაქვს ექაუნთი? დარეგისტრირდი"
    : "უკვე გაქვს ექაუნთი? შესვლა";
  authErrorMsg.style.display = "none";

  if (isLoginMode) {
    nameGroup.style.display = "none";
    authNameInput.required = false;
  } else {
    nameGroup.style.display = "flex";
    authNameInput.required = true;
  }
});

// Handle Auth Form Submission
authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("authEmail").value;
  const password = authPasswordInput.value;
  const nickname = authNameInput.value;

  authSubmitBtn.textContent = "მიმდინარეობს...";
  authErrorMsg.style.display = "none";

  try {
    if (isLoginMode) {
      await signInWithEmailAndPassword(auth, email, password);
    } else {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
      await updateProfile(userCredential.user, { displayName: nickname });
    }
    authForm.reset();
  } catch (error) {
    console.error("Auth Error:", error);
    authErrorMsg.style.display = "block";
    if (error.code === "auth/weak-password") {
      authErrorMsg.innerHTML =
        "❌ Firebase დაცვა: პაროლი უნდა იყოს მინიმუმ 6 სიმბოლო.";
    } else if (error.code === "auth/operation-not-allowed") {
      authErrorMsg.innerHTML =
        "❌ Firebase შეცდომა: ელ-ფოსტით ავტორიზაცია გამორთულია Firebase Console-ში. გთხოვთ ჩართოთ Email/Password პროვაიდერი.";
    } else if (error.code === "auth/email-already-in-use") {
      authErrorMsg.innerHTML =
        "❌ ეს ელ-ფოსტა უკვე დაკავებულია სხვა მომხმარებლის მიერ.";
    } else if (error.code === "auth/invalid-credential") {
      authErrorMsg.innerHTML =
        "❌ არასწორი ელ-ფოსტა ან პაროლი.";
    } else if (error.code === "auth/invalid-email") {
      authErrorMsg.innerHTML =
        "❌ არასწორი ელ-ფოსტის ფორმატი.";
    } else {
      authErrorMsg.innerHTML =
        "❌ შეცდომა (" + error.code + "): " + error.message;
    }
    authSubmitBtn.textContent = isLoginMode ? "შესვლა" : "რეგისტრაცია";
  }
});

// Logout Button
document.getElementById("logoutBtn").addEventListener("click", () => {
  signOut(auth);
});

// Listen for Auth changes
onAuthStateChanged(auth, (user) => {
  if (user) {
    authScreen.style.display = "none";
    appScreen.style.display = "flex";
    authSubmitBtn.textContent = isLoginMode ? "შესვლა" : "რეგისტრაცია";

    const displayName = user.displayName || user.email.split("@")[0];
    document.getElementById("displayNameDisplay").textContent = displayName;

    const q = query(
      collection(db, "trades"),
      where("uid", "==", user.uid),
    );
    unsubscribeRealtime = onSnapshot(q, (snapshot) => {
      trades = [];
      snapshot.forEach((doc) => {
        trades.push({ id: doc.id, ...doc.data() });
      });
      renderDashboard();
    }, (error) => {
      console.error("Firestore error:", error);
      alert("მონაცემების ჩატვირთვა ვერ მოხერხდა. სავარაუდოდ Firebase Rules-ის 30 დღიანი ვადა ამოიწურა ან არ გაქვთ წვდომა. დეტალები: " + error.message);
    });
  } else {
    authScreen.style.display = "flex";
    appScreen.style.display = "none";
    trades = [];
    if (unsubscribeRealtime) unsubscribeRealtime();
  }
});

function renderDashboard() {
  updateStats();
  renderTable();
  renderCalendar();
  renderWeeklySummary();
}

function updateStats() {
  if (trades.length === 0) {
    document.getElementById("statWinRate").textContent = "0%";
    document.getElementById("statTotalPnL").textContent = "$0";
    document.getElementById("statProfitFactor").textContent = "0.00";
    document.getElementById("statStreak").innerHTML = "0 -";
    return;
  }

  let wins = 0,
    losses = 0,
    grossProfit = 0,
    grossLoss = 0,
    totalPnl = 0;
  
  trades.forEach((t) => {
    // Fallback to 0 to prevent NaN propagation
    const amount = parseFloat(t.pnl) || 0;
    totalPnl += amount;
    if (amount > 0) {
      wins++;
      grossProfit += amount;
    } else if (amount < 0) {
      losses++;
      grossLoss += Math.abs(amount);
    }
  });

  const totalFinished = wins + losses;
  const winRate =
    totalFinished > 0 ? ((wins / totalFinished) * 100).toFixed(1) : 0;
  const winRateEl = document.getElementById("statWinRate");
  winRateEl.textContent = `${winRate}%`;
  winRateEl.className = `card-value mono-font ${winRate >= 50 ? "green" : "red"}`;

  const pnlEl = document.getElementById("statTotalPnL");
  pnlEl.textContent = `${totalPnl >= 0 ? "+" : ""}$${totalPnl}`;
  pnlEl.className = `card-value mono-font ${totalPnl >= 0 ? "green" : "red"}`;

  const pf =
    grossLoss > 0
      ? (grossProfit / grossLoss).toFixed(2)
      : grossProfit > 0
        ? "MAX"
        : "0.00";
  document.getElementById("statProfitFactor").textContent = pf;

  let currentStreak = 0,
    streakType = null;

  // Sort by timestamp instead of date for millisecond chronological order
  const sortedTrades = [...trades].sort(
    (a, b) => b.timestamp - a.timestamp,
  );
  
  for (let t of sortedTrades) {
    const amount = parseFloat(t.pnl) || 0;
    if (amount === 0) continue;
    const type = amount > 0 ? "W" : "L";
    if (streakType === null) {
      streakType = type;
      currentStreak++;
    } else if (streakType === type) {
      currentStreak++;
    } else {
      break;
    }
  }

  const streakEl = document.getElementById("statStreak");
  if (currentStreak === 0) {
    streakEl.innerHTML = `0 -`;
    streakEl.style.color = "var(--text-muted)";
  } else if (streakType === "W") {
    streakEl.innerHTML = `${currentStreak} მოგება 🔥`;
    streakEl.style.color = "#f59e0b";
  } else {
    streakEl.innerHTML = `${currentStreak} წაგება ❄️`;
    streakEl.style.color = "var(--danger)";
  }
}

function renderTable() {
  const tbody = document.getElementById("tradesTableBody");
  tbody.innerHTML = "";

  // Display filter state in table title
  const title = document.getElementById("tradesSectionTitle");
  if (activeFilterDate) {
    title.innerHTML = `<i class="fa-solid fa-list" style="color: var(--accent-blue)"></i> ბოლო თრეიდები <span class="badge" style="background: var(--accent-blue); color: white; cursor: pointer; margin-left: 10px;" onclick="window.filterByDate(null)">ფილტრი: ${activeFilterDate} ✕</span>`;
  } else {
    title.innerHTML = `<i class="fa-solid fa-list" style="color: var(--accent-blue)"></i> ბოლო თრეიდები`;
  }

  if (trades.length === 0) {
    document.getElementById("emptyTableMsg").style.display = "block";
    return;
  }
  document.getElementById("emptyTableMsg").style.display = "none";

  const sortedTrades = [...trades].sort(
    (a, b) => b.timestamp - a.timestamp,
  );

  // Filter by active date if selected
  let displayedTrades = sortedTrades;
  if (activeFilterDate) {
    displayedTrades = sortedTrades.filter((t) => t.date === activeFilterDate);
  }

  const recentTrades = displayedTrades.slice(0, 15);

  if (recentTrades.length === 0 && activeFilterDate) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 20px;">ამ დღეს თრეიდები არ მოიძებნა.</td></tr>`;
    return;
  }

  recentTrades.forEach((trade) => {
    const amount = parseFloat(trade.pnl) || 0;
    
    // Use saved trade.result value instead of calculating from P&L to ensure UX consistency
    let badgeClass = "be",
      resultText = "B.E.",
      pnlClass = "",
      pnlSign = "";

    if (trade.result === "მოგება") {
      badgeClass = "win";
      resultText = "მოგება";
    } else if (trade.result === "წაგება") {
      badgeClass = "loss";
      resultText = "წაგება";
    } else {
      badgeClass = "be";
      resultText = "B.E.";
    }

    if (amount > 0) {
      pnlClass = "green";
      pnlSign = "+";
    } else if (amount < 0) {
      pnlClass = "red";
      pnlSign = "";
    } else {
      pnlClass = "text-muted";
      pnlSign = "";
    }

    const row = document.createElement("tr");
    row.className = "trade-row";
    row.innerHTML = `
              <td style="color: var(--text-muted); font-size: 11px;">${trade.date}</td>
              <td><strong>${(trade.pair || '').toUpperCase()}</strong></td>
              <td>${trade.strategy}</td>
              <td><span class="badge ${badgeClass}">${resultText}</span></td>
              <td class="mono-font" style="text-align: right; color: var(--${pnlClass === "green" ? "success" : pnlClass === "red" ? "danger" : "text-muted"});">
                  ${pnlSign}$${amount}
              </td>
              <td style="text-align: center;">
                  <div class="action-buttons">
                      <button class="btn-view-note" onclick="window.openViewModal('${trade.id}')" title="დეტალები"><i class="fa-regular fa-file-lines"></i></button>
                      <button class="btn-delete-trade" onclick="window.deleteTrade('${trade.id}')" title="წაშლა"><i class="fa-solid fa-trash-can"></i></button>
                  </div>
              </td>
          `;
    tbody.appendChild(row);
  });
}

function renderCalendar() {
  const year = displayDate.getFullYear();
  const month = displayDate.getMonth();
  document.getElementById("calendarMonthLabel").textContent =
    `${monthNames[month]} ${year}`;

  const firstDayIndex = new Date(year, month, 1).getDay();
  const startDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = document.getElementById("calendarGrid");

  grid.innerHTML = `
          <div class="cal-day-name">ორშ</div><div class="cal-day-name">სამშ</div><div class="cal-day-name">ოთხ</div>
          <div class="cal-day-name">ხუთ</div><div class="cal-day-name">პარ</div><div class="cal-day-name" style="color: #555;">შაბ</div><div class="cal-day-name" style="color: #555;">კვი</div>
      `;

  for (let i = 0; i < startDay; i++) {
    grid.innerHTML += `<div class="cal-cube inactive"></div>`;
  }

  const today = new Date();
  const isCurrentMonthYear =
    today.getMonth() === month && today.getFullYear() === year;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateString = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    let dayPnL = 0;
    let hasTrade = false;

    trades.forEach((t) => {
      if (t.date === dateString) {
        dayPnL += parseFloat(t.pnl) || 0;
        hasTrade = true;
      }
    });

    let cubeClass = "cal-cube empty",
      pnlDisplay = "";
    if (hasTrade) {
      if (dayPnL > 0) {
        cubeClass = "cal-cube win";
        pnlDisplay = `+$${dayPnL}`;
      } else if (dayPnL < 0) {
        cubeClass = "cal-cube loss";
        pnlDisplay = `-$${Math.abs(dayPnL)}`;
      } else {
        cubeClass = "cal-cube";
        pnlDisplay = `$0`;
      }
    }

    if (isCurrentMonthYear && today.getDate() === day) {
      cubeClass += " today";
    }

    const isSelected = activeFilterDate === dateString;
    const selectedStyle = isSelected ? "border: 1px solid var(--accent-blue); box-shadow: 0 0 10px var(--accent-blue-glow);" : "";

    grid.innerHTML += `
      <div class="${cubeClass}" onclick="window.filterByDate('${dateString}')" ondblclick="window.openAddModalWithDate('${dateString}')" style="${selectedStyle}">
        <div class="cal-date">${day}</div>
        <div class="cal-pnl mono-font">${pnlDisplay}</div>
      </div>
    `;
  }
}

// Filter function for calendar click
window.filterByDate = (dateString) => {
  if (activeFilterDate === dateString || dateString === null) {
    activeFilterDate = null;
  } else {
    activeFilterDate = dateString;
  }
  renderDashboard();
};

// Open add trade modal prefilled with selected date on double click
window.openAddModalWithDate = (dateString) => {
  document.getElementById("tradeDate").value = dateString;
  document.getElementById("modalOverlay").classList.add("active");
};

function renderWeeklySummary() {
  const year = displayDate.getFullYear();
  const month = displayDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const container = document.getElementById("weeklyListContainer");
  container.innerHTML = "";

  const weeks = [
    { name: "კვირა 1", start: 1, end: 7, pnl: 0, count: 0 },
    { name: "კვირა 2", start: 8, end: 14, pnl: 0, count: 0 },
    { name: "კვირა 3", start: 15, end: 21, pnl: 0, count: 0 },
    { name: `კვირა 4`, start: 22, end: daysInMonth, pnl: 0, count: 0 },
  ];

  trades.forEach((t) => {
    if (!t.date) return;
    
    // Timezone-safe date split instead of parsing UTC string locally
    const [tYear, tMonthStr, tDayStr] = t.date.split("-").map(Number);
    const tMonth = tMonthStr - 1;
    const tDay = tDayStr;

    if (tYear === year && tMonth === month) {
      const amount = parseFloat(t.pnl) || 0;
      if (tDay <= 7) {
        weeks[0].pnl += amount;
        weeks[0].count++;
      } else if (tDay <= 14) {
        weeks[1].pnl += amount;
        weeks[1].count++;
      } else if (tDay <= 21) {
        weeks[2].pnl += amount;
        weeks[2].count++;
      } else {
        weeks[3].pnl += amount;
        weeks[3].count++;
      }
    }
  });

  let maxAbsPnl = Math.max(...weeks.map((w) => Math.abs(w.pnl)));
  if (maxAbsPnl === 0) maxAbsPnl = 1;

  weeks.forEach((w) => {
    // Show week if there are active trades (even if net pnl sums to exactly 0)
    if (w.count > 0) {
      const isProfit = w.pnl >= 0;
      const pnlClass = isProfit ? "profit" : "loss";
      const sign = isProfit ? "+" : "-";
      const width = Math.max(10, (Math.abs(w.pnl) / maxAbsPnl) * 100);

      container.innerHTML += `
                  <div class="week-item">
                      <div class="week-header">
                          <span class="week-name">${w.name} (${w.start}-${w.end} რიცხვი)</span>
                          <span class="week-pnl ${pnlClass} mono-font">${sign}$${Math.abs(w.pnl)}</span>
                      </div>
                      <div class="progress-track"><div class="progress-fill ${pnlClass}" style="width: ${width}%"></div></div>
                  </div>
              `;
    }
  });

  if (container.innerHTML === "") {
    container.innerHTML =
      '<div style="color: var(--text-muted); text-align: center;">ამ თვეში ტრანზაქციები არ მოიძებნა.</div>';
  }
}

window.openViewModal = (tradeId) => {
  const trade = trades.find((t) => t.id === tradeId);
  if (!trade) return;

  document.getElementById("viewModalTitle").textContent =
    `${(trade.pair || '').toUpperCase()} - ${trade.strategy}`;
  document.getElementById("viewModalSubtitle").textContent =
    `თარიღი: ${trade.date} | შედეგი: $${parseFloat(trade.pnl) || 0}`;

  const notesEl = document.getElementById("viewModalNotes");
  if (trade.notes && trade.notes.trim() !== "") {
    notesEl.textContent = trade.notes;
  } else {
    notesEl.textContent = "ამ თრეიდზე ნოუთი არ დაგიმატებია.";
    notesEl.style.color = "var(--text-muted)";
    notesEl.style.fontStyle = "italic";
  }

  const imageContainer = document.getElementById("viewModalImageContainer");
  const imageEl = document.getElementById("viewModalImage");

  if (trade.image) {
    imageEl.src = trade.image;
    imageContainer.style.display = "block";
  } else {
    imageEl.src = "";
    imageContainer.style.display = "none";
  }

  document.getElementById("viewTradeModal").classList.add("active");
};

window.deleteTrade = async (tradeId) => {
  if (
    confirm(
      "ნამდვილად გსურთ ამ თრეიდის წაშლა? მონაცემი Cloud-იდან წაიშლება.",
    )
  ) {
    try {
      await deleteDoc(doc(db, "trades", tradeId));
    } catch (e) {
      console.error("შეცდომა წაშლისას: ", e);
    }
  }
};

const modalOverlay = document.getElementById("modalOverlay");
document.getElementById("openModalBtn").addEventListener("click", () => {
  // Local date string instead of UTC
  const localDate = new Date();
  const year = localDate.getFullYear();
  const month = String(localDate.getMonth() + 1).padStart(2, "0");
  const day = String(localDate.getDate()).padStart(2, "0");
  document.getElementById("tradeDate").value = `${year}-${month}-${day}`;
  modalOverlay.classList.add("active");
});

document.getElementById("closeModalBtn").addEventListener("click", () =>
  modalOverlay.classList.remove("active"),
);
document.getElementById("closeViewModalBtn").addEventListener("click", () =>
  document.getElementById("viewTradeModal").classList.remove("active"),
);

document.getElementById("prevMonthBtn").addEventListener("click", () => {
  displayDate.setMonth(displayDate.getMonth() - 1);
  renderCalendar();
  renderWeeklySummary();
});
document.getElementById("nextMonthBtn").addEventListener("click", () => {
  displayDate.setMonth(displayDate.getMonth() + 1);
  renderCalendar();
  renderWeeklySummary();
});

// Submit Form - Upload to ImgBB
document.getElementById("tradeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById("screenshot");
  const submitBtn = document.getElementById("submitBtn");
  submitBtn.textContent = "ინახება...";
  submitBtn.disabled = true;

  const user = auth.currentUser;
  if (!user) return;

  const resultVal = document.getElementById("result").value;
  const pnlVal = parseFloat(document.getElementById("pnl").value) || 0;

  // Form value validation for consistency
  if (resultVal === "მოგება" && pnlVal <= 0) {
    alert("მოგებული თრეიდისთვის P&L უნდა იყოს 0-ზე მეტი!");
    submitBtn.disabled = false;
    submitBtn.textContent = "ღრუბელში შენახვა";
    return;
  }
  if (resultVal === "წაგება" && pnlVal >= 0) {
    alert("წაგებული თრეიდისთვის P&L უნდა იყოს 0-ზე ნაკლები!");
    submitBtn.disabled = false;
    submitBtn.textContent = "ღრუბელში შენახვა";
    return;
  }
  if (resultVal === "ნეიტრალური" && pnlVal !== 0) {
    alert("ნეიტრალური თრეიდისთვის P&L უნდა იყოს 0!");
    submitBtn.disabled = false;
    submitBtn.textContent = "ღრუბელში შენახვა";
    return;
  }

  const saveToFirestore = async (imageUrl) => {
    try {
      const dateVal = document.getElementById("tradeDate").value;
      await addDoc(collection(db, "trades"), {
        uid: user.uid,
        timestamp: Date.now(),
        date: dateVal,
        pair: document.getElementById("pair").value,
        strategy: document.getElementById("strategy").value,
        result: resultVal,
        pnl: document.getElementById("pnl").value,
        notes: document.getElementById("notes").value,
        image: imageUrl,
      });

      // Update display date to match added trade month
      const [y, m, d] = dateVal.split("-").map(Number);
      displayDate = new Date(y, m - 1, d);

      e.target.reset();
      document.getElementById("modalOverlay").classList.remove("active");
    } catch (error) {
      alert("ბაზაში შენახვა ვერ მოხერხდა: " + error.message);
    } finally {
      submitBtn.textContent = "ღრუბელში შენახვა";
      submitBtn.disabled = false;
    }
  };

  // Upload image to ImgBB with progress tracking
  if (fileInput.files && fileInput.files[0]) {
    const file = fileInput.files[0];
    const formData = new FormData();
    formData.append("image", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, true);

    // Track upload progress
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const progress = Math.round((event.loaded / event.total) * 100);
        submitBtn.textContent = `ატვირთვა: ${progress}%`;
      }
    };

    xhr.onload = async () => {
      if (xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText);
          if (response.success) {
            await saveToFirestore(response.data.url);
          } else {
            throw new Error("ატვირთვა ვერ მოხერხდა");
          }
        } catch (error) {
          alert("შეცდომა სურათის დამუშავებისას: " + error.message);
          submitBtn.disabled = false;
          submitBtn.textContent = "ღრუბელში შენახვა";
        }
      } else {
        alert("ImgBB სერვერმა დააბრუნა შეცდომა: " + xhr.statusText);
        submitBtn.disabled = false;
        submitBtn.textContent = "ღრუბელში შენახვა";
      }
    };

    xhr.onerror = () => {
      alert("ქსელის შეცდომა ImgBB-ზე ატვირთვისას.");
      submitBtn.disabled = false;
      submitBtn.textContent = "ღრუბელში შენახვა";
    };

    xhr.send(formData);
  } else {
    saveToFirestore(null);
  }
});
