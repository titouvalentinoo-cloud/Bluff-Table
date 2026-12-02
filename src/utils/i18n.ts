import type { TargetRank } from "../types/game";
import type { GameLanguage } from "./graphicsSettings";

export interface Translations {
  brand: string;
  // Auth
  authTagline: string;
  authDesc: string;
  takeSeat: string;
  createAccount: string;
  needAccount: string;
  haveAccount: string;
  usernameTab: string;
  emailTab: string;
  usernameLabel: string;
  emailLabel: string;
  tableNameLabel: string;
  passwordLabel: string;
  signIn: string;
  registerEnter: string;
  pleaseWait: string;
  quickGuest: string;
  creatingGuest: string;
  guestHint: string;
  orJumpIn: string;
  // Lobby
  leaderboard: string;
  rules: string;
  settings: string;
  sound: string;
  muted: string;
  signOut: string;
  seatedProfile: string;
  guestSession: string;
  registeredMember: string;
  points: string;
  winsLosses: string;
  winRate: string;
  hostTable: string;
  openRoomTitle: string;
  openRoomDesc: string;
  createRoom: string;
  creatingRoom: string;
  viewLeaderboard: string;
  joinByCode: string;
  enterTableTitle: string;
  enterTableDesc: string;
  joinRoom: string;
  joiningTable: string;
  // Game Table
  room: string;
  seatLabel: string;
  youTag: string;
  copyCode: string;
  copied: string;
  copiedCode: string;
  gameRules: string;
  graphicsAndFps: string;
  soundOn: string;
  soundOff: string;
  leaveRoom: string;
  seatPlayers: string;
  seatedCount: string;
  readyCount: string;
  ready: string;
  wait: string;
  markReady: string;
  sitHere: string;
  addAiBot: string;
  startMatch: string;
  waitingForHost: string;
  waitingFor: string;
  thinking: string;
  isThinking: string;
  acting: string;
  yourTurnHint: string;
  mustCallLiarHint: string;
  finishedSpectating: string;
  pileLabel: string;
  cardSingular: string;
  cardPlural: string;
  cardsWord: string;
  cardWord: string;
  callLiar: string;
  claimAce: string;
  claimKing: string;
  claimQueen: string;
  playLockedPrefix: string;
  roundLockedLabel: string;
  aceSingular: string;
  acePlural: string;
  kingSingular: string;
  kingPlural: string;
  queenSingular: string;
  queenPlural: string;
  claimsWord: string;
  toPlayDeclare: string;
  dragToLook: string;
  liarCaught: string;
  bluffedSuffix: string;
  truthReveal: string;
  toldTruthSuffix: string;
  picksUp: string;
  fromPile: string;
  finishes: string;
  continuingPlay: string;
  trashLabel: string;
  buryFourPrefix: string;
  buriedFourVerb: string;
  zoom: string;
  taunt: string;
  tauntNotLying: string;
  tauntDefinitelyLying: string;
  look: string;
  cardsBtn: string;
  roomClosed: string;
  roomClosedDesc: string;
  backToLobby: string;
  joiningRoom: string;
  finalStandings: string;
  winsFirstPlace: string;
  matchOver: string;
  playAgain: string;
  tableLobby: string;
  mainLobby: string;
  aiBotLabel: string;
  // Settings Modal
  settingsTitle: string;
  graphicsQuality: string;
  qualityLow: string;
  qualityMedium: string;
  qualityHigh: string;
  qualityLowDesc: string;
  qualityMediumDesc: string;
  qualityHighDesc: string;
  frameRate: string;
  fpsDesc: string;
  gameLanguageLabel: string;
  voiceLanguageLabel: string;
  barStyleLabel: string;
  barStyleModern: string;
  barStyleClassic: string;
  barStyleDesc: string;
  cameraModeLabel: string;
  cameraLocked: string;
  cameraFreeLook: string;
  cameraModeDesc: string;
  lightingLabel: string;
  lightingOn: string;
  lightingOff: string;
  lightingDesc: string;
  timeModeLabel: string;
  timeModeMorning: string;
  timeModeNight: string;
  timeModeDesc: string;
  langEnglish: string;
  langArabic: string;
  voiceOff: string;
  savedAuto: string;
  done: string;
  // Leaderboard
  top20Title: string;
  loadingStandings: string;
  tryAgain: string;
  noRankedPlayers: string;
  colRank: string;
  colPlayer: string;
  colRecord: string;
  colPoints: string;
  // Rules
  rulesTitle: string;
  rule1Title: string;
  rule1Body: string;
  rule2Title: string;
  rule2Body: string;
  rule3Title: string;
  rule3Body: string;
  rule3Li1: string;
  rule3Li2: string;
  rule4Title: string;
  rule4Body: string;
  gotIt: string;
}

export const TRANSLATIONS: Record<GameLanguage, Translations> = {
  en: {
    brand: "Bluff Table",
    authTagline: "4-Player Online Tavern Card Game",
    authDesc:
      "Twenty cards in the deck, four seats around the felt, and sharp bluffs across the table. Play honest or sell the lie—just do not get caught when the cards flip.",
    takeSeat: "Take Your Seat",
    createAccount: "Create Account",
    needAccount: "Need an account?",
    haveAccount: "Have an account?",
    usernameTab: "Username",
    emailTab: "Email",
    usernameLabel: "Username",
    emailLabel: "Email Address",
    tableNameLabel: "Table Name (optional)",
    passwordLabel: "Password",
    signIn: "Sign In",
    registerEnter: "Register & Enter Lobby",
    pleaseWait: "Please wait...",
    quickGuest: "Quick Test Guest",
    creatingGuest: "Creating Guest Seat...",
    guestHint: "Generates a random guest name per tab for instant 4-player testing.",
    orJumpIn: "or jump straight in",
    leaderboard: "Leaderboard",
    rules: "Rules",
    settings: "Settings",
    sound: "Sound",
    muted: "Muted",
    signOut: "Sign Out",
    seatedProfile: "Seated Player Profile",
    guestSession: "Guest Session",
    registeredMember: "Registered Member",
    points: "Points",
    winsLosses: "Wins / Losses",
    winRate: "Win Rate",
    hostTable: "Host a Table",
    openRoomTitle: "Open a Private 4-Player Room",
    openRoomDesc:
      "Generate a 4-letter room code to invite friends from other devices or browser tabs. Fill any open seats with AI Bots to start a 2–4 player match right away.",
    createRoom: "Create Room",
    creatingRoom: "Creating Room...",
    viewLeaderboard: "View Leaderboard",
    joinByCode: "Join by Code",
    enterTableTitle: "Enter an Active Table",
    enterTableDesc:
      "Have a 4-letter room code from the table host? Type it below to claim an open seat.",
    joinRoom: "Join Room",
    joiningTable: "Joining Table...",
    room: "ROOM",
    seatLabel: "Seat",
    youTag: "(You)",
    copyCode: "Copy Code",
    copied: "Copied",
    copiedCode: "Copied Code",
    gameRules: "Game Rules",
    graphicsAndFps: "Graphics & FPS",
    soundOn: "Sound: On",
    soundOff: "Sound: Off",
    leaveRoom: "Leave Room",
    seatPlayers: "Seat Players",
    seatedCount: "seated",
    readyCount: "ready",
    ready: "Ready",
    wait: "Wait",
    markReady: "Mark Ready",
    sitHere: "Sit Here",
    addAiBot: "Add AI Bot",
    startMatch: "Start Match",
    waitingForHost: "Waiting for host to start...",
    waitingFor: "Waiting for",
    thinking: "Thinking",
    isThinking: "is thinking...",
    acting: "Acting",
    yourTurnHint: "Your Turn · Tap 1–3 cards in your 3D hand",
    mustCallLiarHint: "Last hand on table — CALL LIAR!",
    finishedSpectating: "Finished · Spectating",
    pileLabel: "Pile",
    cardSingular: "Card",
    cardPlural: "Cards",
    cardsWord: "cards",
    cardWord: "card",
    callLiar: "CALL LIAR!",
    claimAce: "CLAIM ACE",
    claimKing: "CLAIM KING",
    claimQueen: "CLAIM QUEEN",
    playLockedPrefix: "PLAY AS",
    roundLockedLabel: "Round locked to",
    aceSingular: "ACE",
    acePlural: "ACES",
    kingSingular: "KING",
    kingPlural: "KINGS",
    queenSingular: "QUEEN",
    queenPlural: "QUEENS",
    claimsWord: "CLAIMS",
    toPlayDeclare: "to play & declare rank",
    dragToLook: "Drag screen to look around",
    liarCaught: "LIAR CAUGHT!",
    bluffedSuffix: "BLUFFED",
    truthReveal: "TRUTH!",
    toldTruthSuffix: "TOLD THE TRUTH",
    picksUp: "picks up",
    fromPile: "from the pile",
    finishes: "finishes",
    continuingPlay: "Continuing play...",
    trashLabel: "Trash",
    buryFourPrefix: "Bury 4",
    buriedFourVerb: "buried 4",
    zoom: "ZOOM",
    taunt: "TAUNT",
    tauntNotLying: "I'm not lying!",
    tauntDefinitelyLying: "I'm definitely lying!",
    look: "LOOK",
    cardsBtn: "CARDS",
    roomClosed: "Room Closed",
    roomClosedDesc:
      "This table is no longer active. Return to the lobby to create or join another room.",
    backToLobby: "Back to Lobby",
    joiningRoom: "Pulling up a chair at Room",
    finalStandings: "Final Table Standings",
    winsFirstPlace: "Wins 1st Place!",
    matchOver: "Match Over",
    playAgain: "Play Again",
    tableLobby: "Table Lobby",
    mainLobby: "Main Lobby",
    aiBotLabel: "AI Bot",
    settingsTitle: "Graphics & Settings",
    graphicsQuality: "Graphics Quality",
    qualityLow: "Low",
    qualityMedium: "Medium",
    qualityHigh: "High",
    qualityLowDesc:
      "Smooth performance for budget phones: disables real-time shadows and MSAA while keeping the 3D bar, avatars, warm lighting, and cards.",
    qualityMediumDesc:
      "Balanced mobile preset: smooth anti-aliasing and 1024px key shadows without heavy GPU load.",
    qualityHighDesc:
      "Full visual fidelity: high-DPI rendering, 2048px soft shadows, and full environment reflections.",
    frameRate: "Frame Rate",
    fpsDesc: "30 FPS saves battery on entry-level phones; 60 or 90 FPS delivers fluid motion.",
    gameLanguageLabel: "Game Language",
    voiceLanguageLabel: "Voice Language",
    barStyleLabel: "Bar Style",
    barStyleModern: "Modern Tavern",
    barStyleClassic: "Classic Saloon",
    barStyleDesc: "Switch between the 3D tavern model and the classic wood saloon interior.",
    cameraModeLabel: "Camera Mode",
    cameraLocked: "Locked",
    cameraFreeLook: "Free Look",
    cameraModeDesc:
      "Locked automatically follows the active player and tilts to your cards; Free Look lets you drag to look around.",
    lightingLabel: "Lighting",
    lightingOn: "ON",
    lightingOff: "OFF",
    lightingDesc:
      "Turn off extra dynamic lights and shadows for maximum FPS on low-end phones.",
    timeModeLabel: "Mode",
    timeModeMorning: "Morning",
    timeModeNight: "Night",
    timeModeDesc: "Switch between bright warm daylight and moody evening bar lighting.",
    langEnglish: "English",
    langArabic: "العربية",
    voiceOff: "Off",
    savedAuto: "Saved automatically",
    done: "Done",
    top20Title: "Top 20 Leaderboard",
    loadingStandings: "Loading tavern standings...",
    tryAgain: "Try Again",
    noRankedPlayers: "No ranked players yet. Finish a match to claim the top spot.",
    colRank: "Rank",
    colPlayer: "Player",
    colRecord: "Record",
    colPoints: "Points",
    rulesTitle: "How to Play Bluff Table",
    rule1Title: "01. The 20-Card Deck",
    rule1Body:
      "Every match uses a freshly shuffled 20-card deck: 6 Kings, 6 Queens, 6 Aces, and 2 Wild Jokers. Each seated player is dealt 5 cards.",
    rule2Title: "02. Play Honest or Bluff",
    rule2Body:
      "On your 20-second turn, select 1 to 3 cards from your hand and choose what rank you are claiming (Ace, King, or Queen). Wild Jokers count as valid matches for any claimed rank.",
    rule3Title: "03. Calling Liar",
    rule3Body:
      "When the previous player places cards down, you can either play your own cards or hit CALL LIAR! to flip their cards face-up:",
    rule3Li1:
      "If any revealed card does not match the claimed rank (and is not a Wild Joker), the accused liar picks up all cards from the center pile.",
    rule3Li2:
      "If every revealed card is valid, the challenger was wrong and picks up all cards from the center pile.",
    rule4Title: "04. Empty-Hand Win & Points",
    rule4Body:
      "Empty your hand—and survive any final CALL LIAR! challenge—to lock in your rank (1st, 2nd, 3rd). 1st place earns +100 points and +1 Win; others lose -25 points (min 0).",
    gotIt: "Got It"
  },
  ar: {
    brand: "طاولة الخداع",
    authTagline: "لعبة ورق جماعية عبر الإنترنت لـ 4 لاعبين",
    authDesc:
      "عشرون ورقة في المجموعة، أربعة مقاعد حول الطاولة، وخدع ذكية بين اللاعبين. العب بصدق أو بع الكذبة—المهم ألا تُكشف عند قلب الأوراق.",
    takeSeat: "اجلس إلى الطاولة",
    createAccount: "إنشاء حساب",
    needAccount: "تحتاج حساباً؟",
    haveAccount: "لديك حساب؟",
    usernameTab: "اسم المستخدم",
    emailTab: "البريد",
    usernameLabel: "اسم المستخدم",
    emailLabel: "البريد الإلكتروني",
    tableNameLabel: "اسم اللاعب (اختياري)",
    passwordLabel: "كلمة المرور",
    signIn: "تسجيل الدخول",
    registerEnter: "تسجيل ودخول الردهة",
    pleaseWait: "يرجى الانتظار...",
    quickGuest: "ضيف سريع للتجربة",
    creatingGuest: "جاري تجهيز المقعد...",
    guestHint: "ينشئ اسماً عشوائياً لكل تبويب لتجربة فورية لأربعة لاعبين.",
    orJumpIn: "أو ادخل مباشرة",
    leaderboard: "لوحة المتصدرين",
    rules: "القوانين",
    settings: "الإعدادات",
    sound: "الصوت",
    muted: "صامت",
    signOut: "تسجيل الخروج",
    seatedProfile: "ملف اللاعب",
    guestSession: "جلسة ضيف",
    registeredMember: "عضو مسجل",
    points: "النقاط",
    winsLosses: "فوز / خسارة",
    winRate: "نسبة الفوز",
    hostTable: "استضافة طاولة",
    openRoomTitle: "افتح غرفة خاصة لـ 4 لاعبين",
    openRoomDesc:
      "أنشئ رمز غرفة من 4 أحرف لدعوة الأصدقاء. يمكنك ملء المقاعد الفارغة ببوتات ذكية والبدء فوراً.",
    createRoom: "إنشاء غرفة",
    creatingRoom: "جاري الإنشاء...",
    viewLeaderboard: "عرض المتصدرين",
    joinByCode: "الانضمام برمز",
    enterTableTitle: "ادخل طاولة نشطة",
    enterTableDesc: "هل لديك رمز غرفة من 4 أحرف؟ أدخله أدناه للانضمام.",
    joinRoom: "انضمام لغرفة",
    joiningTable: "جاري الانضمام...",
    room: "غرفة",
    seatLabel: "مقعد",
    youTag: "(أنت)",
    copyCode: "نسخ الرمز",
    copied: "تم النسخ",
    copiedCode: "تم نسخ الرمز",
    gameRules: "قوانين اللعبة",
    graphicsAndFps: "الرسومات والإطارات",
    soundOn: "الصوت: يعمل",
    soundOff: "الصوت: صامت",
    leaveRoom: "مغادرة الغرفة",
    seatPlayers: "ترتيب المقاعد",
    seatedCount: "جالس",
    readyCount: "جاهز",
    ready: "جاهز",
    wait: "انتظار",
    markReady: "أنا جاهز",
    sitHere: "اجلس هنا",
    addAiBot: "إضافة بوت",
    startMatch: "بدء اللعب",
    waitingForHost: "بانتظار المضيف لبدء اللعب...",
    waitingFor: "بانتظار",
    thinking: "يفكر...",
    isThinking: "يفكر...",
    acting: "يلعب",
    yourTurnHint: "دورك · اختر 1–3 أوراق من يدك",
    mustCallLiarHint: "آخر أوراق على الطاولة — قل كذاب!",
    finishedSpectating: "أنهيت اللعب · مشاهدة",
    pileLabel: "الكومة",
    cardSingular: "ورقة",
    cardPlural: "أوراق",
    cardsWord: "أوراق",
    cardWord: "ورقة",
    callLiar: "كذاب!",
    claimAce: "آس (A)",
    claimKing: "ملك (K)",
    claimQueen: "ملكة (Q)",
    playLockedPrefix: "العب كـ",
    roundLockedLabel: "الجولة مقفلة على",
    aceSingular: "آس",
    acePlural: "آس",
    kingSingular: "ملك",
    kingPlural: "ملوك",
    queenSingular: "ملكة",
    queenPlural: "ملكات",
    claimsWord: "يدّعي",
    toPlayDeclare: "ليلعب ويعلن الرتبة",
    dragToLook: "اسحب الشاشة للنظر حولك",
    liarCaught: "تم كشف الكذب!",
    bluffedSuffix: "كذب",
    truthReveal: "صادق!",
    toldTruthSuffix: "لعب بصدق",
    picksUp: "يسحب",
    fromPile: "من الكومة",
    finishes: "أنهى في المركز",
    continuingPlay: "يستمر اللعب...",
    trashLabel: "السلة",
    buryFourPrefix: "دفن 4",
    buriedFourVerb: "دفن أربعة",
    zoom: "تكبير",
    taunt: "استفزاز",
    tauntNotLying: "أنا لا أكذب!",
    tauntDefinitelyLying: "أنا أكذب بالتأكيد!",
    look: "نظرة",
    cardsBtn: "الأوراق",
    roomClosed: "الغرفة مغلقة",
    roomClosedDesc: "هذه الطاولة لم تعد نشطة. عد إلى الردهة لإنشاء أو الانضمام لغرفة أخرى.",
    backToLobby: "العودة للردهة",
    joiningRoom: "جاري دخول الغرفة",
    finalStandings: "الترتيب النهائي",
    winsFirstPlace: "فاز بالمركز الأول!",
    matchOver: "انتهت المباراة",
    playAgain: "العب مجدداً",
    tableLobby: "ردهة الطاولة",
    mainLobby: "الردهة الرئيسية",
    aiBotLabel: "بوت ذكي",
    settingsTitle: "الرسومات والإعدادات",
    graphicsQuality: "جودة الرسومات",
    qualityLow: "منخفضة",
    qualityMedium: "متوسطة",
    qualityHigh: "عالية",
    qualityLowDesc:
      "أداء سلس للهواتف الاقتصادية: يعطّل الظلال الفورية مع الحفاظ على البار والشخصيات والأوراق.",
    qualityMediumDesc: "توازن مثالي للهواتف: تنعيم حواف وظلال خفيفة بدقة 1024.",
    qualityHighDesc: "أقصى جودة بصرية: دقة عالية وظلال ناعمة 2048 وانعكاسات كاملة.",
    frameRate: "معدل الإطارات",
    fpsDesc: "30 إطار يوفر البطارية؛ 60 أو 90 إطار لحركة فائقة السلاسة.",
    gameLanguageLabel: "لغة اللعبة",
    voiceLanguageLabel: "لغة الصوت",
    barStyleLabel: "طراز البار",
    barStyleModern: "الحانة الحديثة",
    barStyleClassic: "الصالون الكلاسيكي",
    barStyleDesc: "بدّل بين نموذج الحانة ثلاثي الأبعاد والصالون الخشبي الكلاسيكي.",
    cameraModeLabel: "وضع الكاميرا",
    cameraLocked: "تثبيت الكاميرا",
    cameraFreeLook: "نظرة حرة",
    cameraModeDesc:
      "تثبيت الكاميرا يتتبع اللاعب النشط ويميل لأوراقك تلقائياً؛ نظرة حرة تتيح لك السحب للنظر حولك.",
    lightingLabel: "الإضاءة",
    lightingOn: "تشغيل",
    lightingOff: "إيقاف",
    lightingDesc: "أوقف الإضاءة الديناميكية والظلال الإضافية لأقصى سرعة على الهواتف الاقتصادية.",
    timeModeLabel: "الوضع",
    timeModeMorning: "صباح",
    timeModeNight: "ليل",
    timeModeDesc: "بدّل بين ضوء النهار الدافئ وإضاءة المساء الهادئة في البار.",
    langEnglish: "English",
    langArabic: "العربية",
    voiceOff: "صامت",
    savedAuto: "يُحفظ تلقائياً",
    done: "تم",
    top20Title: "أفضل 20 لاعباً",
    loadingStandings: "جاري تحميل الترتيب...",
    tryAgain: "حاول مجدداً",
    noRankedPlayers: "لا يوجد لاعبون مصنفون بعد.",
    colRank: "المركز",
    colPlayer: "اللاعب",
    colRecord: "السجل",
    colPoints: "النقاط",
    rulesTitle: "كيف تلعب طاولة الخداع",
    rule1Title: "01. مجموعة الـ 20 ورقة",
    rule1Body:
      "كل مباراة تستخدم 20 ورقة: 6 ملوك، 6 ملكات، 6 آس، و2 جوكر. يحصل كل لاعب على 5 أوراق.",
    rule2Title: "02. العب بصدق أو اخدع",
    rule2Body:
      "في دورك (20 ثانية)، اختر 1 إلى 3 أوراق وأعلن أي رتبة تريدها (آس، ملك، أو ملكة). الجوكر يطابق أي رتبة.",
    rule3Title: "03. كشف الكذب",
    rule3Body: "عندما يلعب اللاعب السابق أوراقه، يمكنك اللعب أو الضغط على كذاب! لقلب أوراقه:",
    rule3Li1: "إذا كانت أي ورقة لا تطابق الرتبة المعلنة (وليست جوكر)، يسحب الكاذب كل أوراق الكومة.",
    rule3Li2: "إذا كانت كل الأوراق مطابقة، يسحب المتحدّي كل أوراق الكومة.",
    rule4Title: "04. الفوز بإفراغ اليد والنقاط",
    rule4Body:
      "أفرغ يدك وانجُ من تحدي كذاب! لتحجز مركزك (الأول، الثاني، الثالث). المركز الأول يحصل على +100 نقطة.",
    gotIt: "فهمت"
  }
};

export function getTranslations(lang: GameLanguage): Translations {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}

export function formatRankLocalized(rank: number, lang: GameLanguage): string {
  if (lang === "ar") {
    if (rank === 1) return "الأول";
    if (rank === 2) return "الثاني";
    if (rank === 3) return "الثالث";
    return "الرابع";
  }
  if (rank === 1) return "1st";
  if (rank === 2) return "2nd";
  if (rank === 3) return "3rd";
  return `${rank}th`;
}

export function getRankClaimLabel(rank: TargetRank, count: number, lang: GameLanguage): string {
  const t = getTranslations(lang);
  if (rank === "A") return count === 1 ? t.aceSingular : t.acePlural;
  if (rank === "K") return count === 1 ? t.kingSingular : t.kingPlural;
  return count === 1 ? t.queenSingular : t.queenPlural;
}

export function formatBuryButtonLabel(rank: TargetRank, lang: GameLanguage): string {
  const t = getTranslations(lang);
  const rankWord =
    rank === "A"
      ? lang === "en"
        ? "Aces"
        : t.acePlural
      : rank === "K"
        ? lang === "en"
          ? "Kings"
          : t.kingPlural
        : lang === "en"
          ? "Queens"
          : t.queenPlural;
  return `${t.buryFourPrefix} ${rankWord}`;
}

export function formatBuryBannerText(
  playerName: string,
  rank: TargetRank,
  lang: GameLanguage
): string {
  const t = getTranslations(lang);
  const rankWord =
    rank === "A"
      ? lang === "en"
        ? "Aces"
        : t.acePlural
      : rank === "K"
        ? lang === "en"
          ? "Kings"
          : t.kingPlural
        : lang === "en"
          ? "Queens"
          : t.queenPlural;
  if (lang === "ar") {
    return `${t.buriedFourVerb} ${rankWord} — ${playerName}!`;
  }
  return `${playerName} ${t.buriedFourVerb} ${rankWord}!`;
}
