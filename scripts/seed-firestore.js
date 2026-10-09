// scripts/seed-firestore.js
const { initializeApp } = require("firebase/app");
const { getFirestore, doc, setDoc } = require("firebase/firestore");
const config = require("../firebase-applet-config.json");

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function seed() {
  console.log("🌱 Starting full database seed for ICPC AAST Aswan Platform...");

  // 1. Squads / Custom Training Groups (Level 1 & Level 2)
  const squads = [
    {
      id: "sq_level_1",
      name: "Level 1",
      description: "C++ Syntax, Fast I/O, Basic Math & Conditions. Lab 1",
      level: "Level 1",
      roomName: "Lab 1",
      sessionMode: "PHYSICAL",
      memberCount: 12,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "sq_level_2",
      name: "Level 2",
      description: "Arrays, Frequency Tables, Strings, Functions & STL. Lab 2",
      level: "Level 2",
      roomName: "Lab 2",
      sessionMode: "PHYSICAL",
      memberCount: 10,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  for (const squad of squads) {
    await setDoc(doc(db, "squads", squad.id), squad);
    console.log(`✓ Squad created: ${squad.name}`);
  }

  // 2. Trainees & Admin Users
  const users = [
    {
      id: "u_admin_mohamed",
      name: "Mohamed Abdalbary",
      email: "mohamedabdalbary89@gmail.com",
      role: "ADMIN",
      cfHandle: "m_abdalbary",
      cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=admin",
      cfRating: 1650,
      cfRank: "Expert",
      group: "Level 1",
      squadId: "sq_level_1",
      totalXp: 1250,
      createdAt: new Date().toISOString(),
    },
    {
      id: "u_ahmed_maher",
      name: "Ahmed Maher",
      email: "ahmed@icpc-aast.com",
      role: "TRAINEE",
      cfHandle: "ahmed_maher",
      cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=ahmed",
      cfRating: 1200,
      cfRank: "Pupil",
      group: "Level 1",
      squadId: "sq_level_1",
      totalXp: 350,
      createdAt: new Date().toISOString(),
    },
    {
      id: "u_mona_cp",
      name: "Mona CP",
      email: "mona@icpc-aast.com",
      role: "TRAINEE",
      cfHandle: "mona_cp",
      cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=mona",
      cfRating: 1350,
      cfRank: "Pupil",
      group: "Level 1",
      squadId: "sq_level_1",
      totalXp: 290,
      createdAt: new Date().toISOString(),
    },
    {
      id: "u_omar_code",
      name: "Omar Code",
      email: "omar@icpc-aast.com",
      role: "TRAINEE",
      cfHandle: "omar_code",
      cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=omar",
      cfRating: 1420,
      cfRank: "Specialist",
      group: "Level 2",
      squadId: "sq_level_2",
      totalXp: 410,
      createdAt: new Date().toISOString(),
    },
    {
      id: "u_youssef_dev",
      name: "Youssef Dev",
      email: "youssef@icpc-aast.com",
      role: "TRAINEE",
      cfHandle: "youssef_dev",
      cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=youssef",
      cfRating: 1100,
      cfRank: "Newbie",
      group: "Level 2",
      squadId: "sq_level_2",
      totalXp: 260,
      createdAt: new Date().toISOString(),
    },
    {
      id: "u_mariam_alg",
      name: "Mariam Alg",
      email: "mariam@icpc-aast.com",
      role: "TRAINEE",
      cfHandle: "mariam_alg",
      cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=mariam",
      cfRating: 1280,
      cfRank: "Pupil",
      group: "Level 1",
      squadId: "sq_level_1",
      totalXp: 320,
      createdAt: new Date().toISOString(),
    },
  ];

  for (const user of users) {
    await setDoc(doc(db, "users", user.id), user);
    console.log(`✓ User created: ${user.name} (${user.email})`);
  }

  // 3. Problem Sheets (Official Codeforces Sheets)
  const sheets = [
    {
      id: "sheet_cf_1",
      title: "Sheet #1: Data type - Conditions",
      description: "Codeforces Juniors Training Sheet 1 covering variables, arithmetic, conditions, and casting.",
      cfSheetUrl: "https://codeforces.com/group/MWSDmqGsZm/contest/219158",
      visibility: "GLOBAL",
      level: 1,
      squadId: "sq_level_1",
      tasksCount: 26,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "sheet_cf_2",
      title: "Sheet #2: Loops",
      description: "Codeforces Sheet 2 covering for loops, while loops, nested loops, and prime numbers.",
      cfSheetUrl: "https://codeforces.com/group/MWSDmqGsZm/contest/219432",
      visibility: "GLOBAL",
      level: 1,
      squadId: "sq_level_1",
      tasksCount: 26,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "sheet_cf_3",
      title: "Sheet #3: Arrays",
      description: "Codeforces Sheet 3 covering 1D/2D arrays, searching, sorting, and frequency arrays.",
      cfSheetUrl: "https://codeforces.com/group/MWSDmqGsZm/contest/219774",
      visibility: "GLOBAL",
      level: 2,
      squadId: "sq_level_2",
      tasksCount: 26,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "sheet_cf_4",
      title: "Sheet #4: Strings",
      description: "Codeforces Sheet 4 covering string operations, palindrome checks, conversion, and subsequences.",
      cfSheetUrl: "https://codeforces.com/group/MWSDmqGsZm/contest/219856",
      visibility: "GLOBAL",
      level: 2,
      squadId: "sq_level_2",
      tasksCount: 26,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  for (const sheet of sheets) {
    await setDoc(doc(db, "sheets", sheet.id), sheet);
    console.log(`✓ Sheet created: ${sheet.title}`);
  }

  // 4. Daily Challenge (لغز اليوم)
  const dailyChallenge = {
    id: "puz_today",
    date: new Date().toISOString().split("T")[0],
    title: "Bug Hunt: Off-by-one in Binary Search",
    category: "BUG_HUNT",
    question: "Which line contains the off-by-one bug causing an infinite loop when the target is not in the array?",
    codeSnippet: "int low = 0, high = n - 1;\nwhile (low <= high) {\n  int mid = (low + high) / 2;\n  if (a[mid] == x) return mid;\n  if (a[mid] < x) low = mid; // Bug!\n  else high = mid - 1;\n}\nreturn -1;",
    options: [
      "low = mid should be low = mid + 1",
      "while (low <= high) should be while (low < high)",
      "mid calculation overflows",
      "high = mid - 1 should be high = mid"
    ],
    correctAnswer: "low = mid should be low = mid + 1",
    explanation: "When a[mid] < x, setting low = mid instead of low = mid + 1 causes an infinite loop when high - low == 1.",
    xpReward: 15,
    updatedAt: new Date().toISOString(),
  };

  await setDoc(doc(db, "daily_challenges", "puz_today"), dailyChallenge);
  console.log(`✓ Daily Challenge created: ${dailyChallenge.title}`);

  // 5. Announcements
  const announcement = {
    id: "ann_welcome",
    title: "مرحباً بكم في منصة ICPC AAST Aswan للموسم الجديد 2026",
    content: "تم إطلاق المنصة وتفعيل المزامنة اللحظية مع قاعدة البيانات. تم توزيع المجموعات إلى Level 1 و Level 2. نرجو من الجميع ربط حسابات Codeforces وحل لغز اليوم.",
    priority: "URGENT",
    author: "Mohamed Abdalbary",
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, "announcements", announcement.id), announcement);
  console.log(`✓ Announcement created: ${announcement.title}`);

  // 6. Training Rooms
  const rooms = [
    {
      id: "room_lab_1",
      roomName: "Lab 1 (Building B)",
      squadName: "Level 1",
      instructor: "Eng. Ahmed Maher",
      sessionMode: "PHYSICAL",
      schedule: "Sunday & Tuesday 4:00 PM (UTC+3)",
      capacity: 35,
    },
    {
      id: "room_lab_2",
      roomName: "Lab 2 (Building C)",
      squadName: "Level 2",
      instructor: "Eng. Mohamed Abdalbary",
      sessionMode: "PHYSICAL",
      schedule: "Monday & Wednesday 4:00 PM (UTC+3)",
      capacity: 30,
    },
  ];

  for (const room of rooms) {
    await setDoc(doc(db, "training_rooms", room.id), room);
    console.log(`✓ Training Room created: ${room.roomName}`);
  }

  // 7. Initial Attendance Session
  const todayDate = new Date().toISOString().split("T")[0];
  const attendanceSession = {
    id: `session_${todayDate.replace(/-/g, "_")}`,
    sessionId: `session_${todayDate.replace(/-/g, "_")}`,
    sessionTitle: `الجلسة التدريبية الأولى — التدريب والتفاعل (${todayDate})`,
    groupId: "all",
    date: todayDate,
    statusMap: {
      "u_ahmed_maher": { present: true, activeInSession: true },
      "u_mona_cp": { present: true, activeInSession: true },
      "u_mariam_alg": { present: true, activeInSession: false },
      "u_omar_code": { present: true, activeInSession: true },
      "u_youssef_dev": { present: false, activeInSession: false },
    },
    metrics: {
      present: 4,
      active: 3,
      absent: 1,
    },
    updatedAt: new Date().toISOString(),
  };

  await setDoc(doc(db, "attendance", attendanceSession.id), attendanceSession);
  console.log(`✓ Attendance Session created: ${attendanceSession.sessionTitle}`);

  console.log("🎉 Database seeding completed successfully! All collections are live and populated in Firestore.");
}

seed().then(() => process.exit(0)).catch((err) => {
  console.error("❌ Seed error:", err);
  process.exit(1);
});
