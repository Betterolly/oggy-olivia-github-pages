(() => {
  'use strict';

  const STORAGE_KEYS = {
    apiKey: 'oggy_olivia_gemini_key',
    model: 'oggy_olivia_gemini_model',
    sisterName: 'oggy_olivia_sister_name',
    muted: 'oggy_olivia_muted',
    history: 'oggy_olivia_chat_history_v1',
    memories: 'oggy_olivia_memories_v1',
  };

  const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

  const SPRITES = {
    oggy: {
      idle: 'assets/oggy_idle.png',
      talk: 'assets/oggy_talk.png',
    },
    olivia: {
      idle: 'assets/olivia_idle.png',
      talk: 'assets/olivia_talk.png',
    },
  };

  const MOOD_EMOJIS = {
    happy: ['😊', '✨', '💙'],
    love: ['💖', '🥰', '💕'],
    shy: ['😳', '💓', '🌸'],
    funny: ['😂', '🤣', '✨'],
    scared: ['😱', '💦', '🫣'],
    proud: ['🌟', '👏', '💛'],
    cozy: ['☕', '💤', '🧡'],
    sad: ['🥺', '🤗', '💙'],
    excited: ['🎉', '⭐', '🤩'],
  };

  // Playful offline tap reactions (works even before API key is added)
  const TAP_REACTIONS = {
    oggy: [
      { speaker: 'oggy', mood: 'funny', text: 'Hehe! Gudgudi ho rahi hai! Miao! Olivia dekho na yeh mujhe chhed rahi hai!' },
      { speaker: 'oggy', mood: 'shy', text: 'Oye hoye! Mere laal naak pe mat chhuo na, main sharma jata hoon!' },
      { speaker: 'oggy', mood: 'love', text: 'Arey waah! Tum kitni sweet ho, dil khush ho gaya mera!' },
      { speaker: 'oggy', mood: 'cozy', text: 'Suno, cockroaches ko chhupne do. Aaj bas hum, Olivia aur masti!' },
    ],
    olivia: [
      { speaker: 'olivia', mood: 'love', text: 'Awww! Thank you so much, bestie! Oggy dekho kitni pyaari hai yeh! 💖' },
      { speaker: 'olivia', mood: 'happy', text: 'Hehe, mera yellow bow kaisa lag raha hai? Aaj mera mood super happy hai! ✨' },
      { speaker: 'olivia', mood: 'shy', text: 'So cute! Tumse aur Oggy se baat karke mera dil ekdum halka ho jata hai!' },
      { speaker: 'olivia', mood: 'proud', text: 'Chalo aaj Oggy ko thoda pyaar se tease karein! 🌸' },
    ],
  };

  // Demo replies if user tries chatting before pasting an API key
  const DEMO_REPLIES = {
    oggy: [
      { speaker: 'oggy', mood: 'excited', text: 'Oye hoye! Settings (⚙️) mein apna free Gemini key paste karo, phir main tumhari har baat yaad rakh ke live baat karunga!' },
    ],
    olivia: [
      { speaker: 'olivia', mood: 'love', text: 'Aww hi! Upar Settings (⚙️) mein Gemini API key daal do, phir hum dono emotions, jokes aur cute baatein yaad rakhenge! 💕' },
    ],
    both: [
      { speaker: 'oggy', mood: 'happy', text: 'Arey waah! Olivia dekho, humari favorite dost aa gayi!' },
      { speaker: 'olivia', mood: 'love', text: 'Yay! Upar Settings (⚙️) mein Gemini key daalo, phir hum dono tumhari saari baatein yaad rakh ke live baat karenge! ✨' },
    ],
  };

  // DOM refs
  const modeBtns = document.querySelectorAll('.mode-btn');
  const charactersRow = document.getElementById('charactersRow');
  const oggyActor = document.getElementById('oggyActor');
  const oliviaActor = document.getElementById('oliviaActor');
  const oggyImg = document.getElementById('oggyImg');
  const oliviaImg = document.getElementById('oliviaImg');
  const speechBubble = document.getElementById('speechBubble');
  const speakerBadge = document.getElementById('speakerBadge');
  const bubbleText = document.getElementById('bubbleText');
  const replayBtn = document.getElementById('replayBtn');
  const statusPill = document.getElementById('statusPill');
  const statusText = document.getElementById('statusText');
  const fxLayer = document.getElementById('fxLayer');
  const muteBtn = document.getElementById('muteBtn');
  const soundOnIcon = document.getElementById('soundOnIcon');
  const soundOffIcon = document.getElementById('soundOffIcon');
  const settingsBtn = document.getElementById('settingsBtn');
  const keyDot = document.getElementById('keyDot');
  const micBtn = document.getElementById('micBtn');
  const chatForm = document.getElementById('chatForm');
  const textInput = document.getElementById('textInput');
  const chips = document.querySelectorAll('.chip');

  // Settings modal refs
  const settingsModal = document.getElementById('settingsModal');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const apiKeyInput = document.getElementById('apiKeyInput');
  const toggleKeyVisBtn = document.getElementById('toggleKeyVisBtn');
  const modelSelect = document.getElementById('modelSelect');
  const sisterNameInput = document.getElementById('sisterNameInput');
  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  const clearChatBtn = document.getElementById('clearChatBtn');
  const settingsFeedback = document.getElementById('settingsFeedback');
  const memoryCountEl = document.getElementById('memoryCount');
  const memoryListEl = document.getElementById('memoryList');

  // Load persisted memory & history
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota issues
    }
  }

  // App state
  let mode = 'both'; // 'oggy' | 'olivia' | 'both'
  let isMuted = localStorage.getItem(STORAGE_KEYS.muted) === 'true';
  let isBusy = false;
  let isListening = false;
  let chatHistory = loadJson(STORAGE_KEYS.history, []);
  let memories = loadJson(STORAGE_KEYS.memories, []);
  let lastTurns = [];
  let mouthTimer = null;
  let activeSpeechRun = 0;

  // Speech recognition setup
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isListening = true;
      micBtn.classList.add('recording');
      setStatus('Sun raha hoon... bolo!');
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        textInput.value = transcript;
        handleUserMessage(transcript);
      }
    };

    recognition.onerror = (event) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        showBubble('both', `Mic issue (${event.error}). Type karke baat kar lo!`);
      }
    };

    recognition.onend = () => {
      isListening = false;
      micBtn.classList.remove('recording');
      if (!isBusy) hideStatus();
    };
  }

  // Helpers for stored settings
  function getApiKey() {
    return (localStorage.getItem(STORAGE_KEYS.apiKey) || '').trim();
  }

  function getModel() {
    return localStorage.getItem(STORAGE_KEYS.model) || DEFAULT_MODEL;
  }

  function getSisterName() {
    return (localStorage.getItem(STORAGE_KEYS.sisterName) || '').trim();
  }

  function updateKeyDot() {
    keyDot.classList.toggle('ready', Boolean(getApiKey()));
  }

  function updateMuteUI() {
    soundOnIcon.classList.toggle('hidden', isMuted);
    soundOffIcon.classList.toggle('hidden', !isMuted);
  }

  function renderMemoryList() {
    if (memoryCountEl) {
      memoryCountEl.textContent = String(memories.length);
    }
    if (!memoryListEl) return;
    if (!memories.length) {
      memoryListEl.innerHTML = '<li class="mem-empty">Abhi koi memory nahi hai. Baat shuru karo, Oggy aur Olivia yaad rakhenge!</li>';
      return;
    }
    memoryListEl.innerHTML = memories
      .slice(-12)
      .reverse()
      .map((m) => `<li>${escapeHtml(m)}</li>`)
      .join('');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function saveMemory(fact) {
    const clean = String(fact || '').trim();
    if (!clean || clean.length < 4 || clean.length > 140) return;
    const lower = clean.toLowerCase();
    if (memories.some((m) => m.toLowerCase() === lower)) return;
    memories.push(clean);
    if (memories.length > 25) memories = memories.slice(-25);
    saveJson(STORAGE_KEYS.memories, memories);
    renderMemoryList();
  }

  function setStatus(text) {
    statusText.textContent = text;
    statusPill.classList.remove('hidden');
  }

  function hideStatus() {
    statusPill.classList.add('hidden');
  }

  // Preload sprites for instant mouth animation
  Object.values(SPRITES).forEach((s) => {
    const i1 = new Image();
    i1.src = s.idle;
    const i2 = new Image();
    i2.src = s.talk;
  });

  // Mode switching
  function setMode(newMode) {
    mode = newMode;
    modeBtns.forEach((b) => {
      const active = b.dataset.mode === newMode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    charactersRow.className = `characters-row mode-${newMode}`;
    stopAllTalking();

    const greetings = {
      oggy: 'Oye hoye! Ab sirf main hoon — mujhe tumhari baatein yaad hain, bolo kaisa feel ho raha hai? 💙',
      olivia: 'Hi sweetie! Ab hum dono dil ki baatein aur cute gossip karenge! 💖',
      both: 'Hi! Oggy aur Olivia dono tumhe miss kar rahe the — bolo kya haal hai? 💙💛',
    };
    showBubble(newMode, greetings[newMode]);
    spawnBurst(newMode === 'olivia' ? oliviaActor : oggyActor, ['✨', '💙', '💛', '💖']);
  }

  // Visual speech bubble
  function showBubble(speaker, text) {
    speechBubble.className = `speech-bubble speaker-${speaker}`;
    speakerBadge.textContent =
      speaker === 'oggy' ? 'Oggy' : speaker === 'olivia' ? 'Olivia' : 'Oggy & Olivia';
    bubbleText.textContent = text;
    void speechBubble.offsetWidth;
    speechBubble.classList.add('bubble-pop');
  }

  // Floating emoji particles
  function spawnBurst(actorEl, emojis = ['💖', '✨', '⭐']) {
    const rect = actorEl.getBoundingClientRect();
    const shellRect = document.querySelector('.app-shell').getBoundingClientRect();
    const cx = rect.left - shellRect.left + rect.width / 2;
    const cy = rect.top - shellRect.top + rect.height * 0.28;

    for (let i = 0; i < 6; i++) {
      const el = document.createElement('span');
      el.className = 'fx-emoji';
      el.textContent = emojis[i % emojis.length];
      el.style.left = `${cx + (Math.random() - 0.5) * 90}px`;
      el.style.top = `${cy + (Math.random() - 0.5) * 35}px`;
      el.style.setProperty('--drift', `${(Math.random() - 0.5) * 70}px`);
      el.style.animationDelay = `${i * 0.05}s`;
      fxLayer.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    }
  }

  // Sprite mouth flapping
  function startTalkingVisual(speaker) {
    stopMouthTimer();
    const isOggy = speaker === 'oggy';
    const targetActor = isOggy ? oggyActor : oliviaActor;
    const otherActor = isOggy ? oliviaActor : oggyActor;
    const targetImg = isOggy ? oggyImg : oliviaImg;
    const frames = SPRITES[speaker];

    targetActor.classList.add('talking');
    targetActor.classList.remove('listening-dim');
    if (mode === 'both') {
      otherActor.classList.remove('talking');
      otherActor.classList.add('listening-dim');
    }

    let open = true;
    targetImg.src = frames.talk;
    mouthTimer = setInterval(() => {
      open = !open;
      targetImg.src = open ? frames.talk : frames.idle;
    }, 170);
  }

  function stopMouthTimer() {
    if (mouthTimer) {
      clearInterval(mouthTimer);
      mouthTimer = null;
    }
    oggyImg.src = SPRITES.oggy.idle;
    oliviaImg.src = SPRITES.olivia.idle;
    oggyActor.classList.remove('talking', 'listening-dim');
    oliviaActor.classList.remove('talking', 'listening-dim');
  }

  function stopAllTalking() {
    activeSpeechRun++;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    stopMouthTimer();
  }

  // Clean emojis before TTS so voice sounds natural
  function cleanForSpeech(text) {
    return text
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function pickVoiceFor(speaker) {
    const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    if (!voices.length) return null;

    const hindiOrIndian = voices.filter(
      (v) =>
        v.lang.toLowerCase().includes('en-in') ||
        v.lang.toLowerCase().includes('hi-in') ||
        v.lang.toLowerCase().includes('hi')
    );
    const pool = hindiOrIndian.length ? hindiOrIndian : voices.filter((v) => v.lang.startsWith('en'));
    if (!pool.length) return voices[0];

    if (speaker === 'olivia') {
      return (
        pool.find((v) => /female|veena|heera|lekha|priya|samantha|neerja|swara|zira/i.test(v.name)) ||
        pool[0]
      );
    }
    return (
      pool.find((v) => /male|rishi|madhur|prabhat|david|daniel|google.*hindi/i.test(v.name)) ||
      pool[pool.length > 1 ? 1 : 0]
    );
  }

  // Speak one turn and return a Promise when finished
  function speakTurn(turn, runId) {
    return new Promise((resolve) => {
      if (runId !== activeSpeechRun) {
        resolve();
        return;
      }

      const speaker = turn.speaker === 'olivia' ? 'olivia' : 'oggy';
      showBubble(speaker, turn.text);
      startTalkingVisual(speaker);

      if (turn.mood && MOOD_EMOJIS[turn.mood]) {
        const actor = speaker === 'olivia' ? oliviaActor : oggyActor;
        spawnBurst(actor, MOOD_EMOJIS[turn.mood]);
      }

      const spokenText = cleanForSpeech(turn.text);
      if (isMuted || !('speechSynthesis' in window) || !spokenText) {
        const readDelay = Math.min(3400, Math.max(1300, spokenText.length * 44));
        setTimeout(() => {
          if (runId === activeSpeechRun) stopMouthTimer();
          resolve();
        }, readDelay);
        return;
      }

      const utter = new SpeechSynthesisUtterance(spokenText);
      const voice = pickVoiceFor(speaker);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = 'en-IN';
      }

      if (speaker === 'oggy') {
        utter.pitch = 0.92;
        utter.rate = 1.04;
      } else {
        utter.pitch = 1.28;
        utter.rate = 1.06;
      }

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (runId === activeSpeechRun) stopMouthTimer();
        resolve();
      };

      utter.onend = done;
      utter.onerror = done;

      setTimeout(done, Math.max(3800, spokenText.length * 98));
      window.speechSynthesis.speak(utter);
    });
  }

  async function playTurns(turns) {
    if (!turns || !turns.length) return;
    stopAllTalking();
    const runId = activeSpeechRun;
    lastTurns = turns;

    for (let i = 0; i < turns.length; i++) {
      if (runId !== activeSpeechRun) break;
      await speakTurn(turns[i], runId);
      if (i < turns.length - 1 && runId === activeSpeechRun) {
        await new Promise((r) => setTimeout(r, 260));
      }
    }
  }

  // Deeply expressive Oggy & Olivia system instructions with persistent memory
  function buildSystemInstruction() {
    const sister = getSisterName();
    const addressLine = sister
      ? `You are talking to "${sister}", a sweet sister who adores Oggy and Olivia. Call her "${sister}" affectionately sometimes.`
      : `You are talking to a sweet sister who adores Oggy and Olivia. Call her "didi", "bestie", or "dost" affectionately sometimes.`;

    const memoryBlock = memories.length
      ? `Things you ALREADY REMEMBER from past chats with her:\n${memories
          .slice(-18)
          .map((m) => `- ${m}`)
          .join('\n')}\nBring up these memories naturally and warmly when relevant!`
      : `No saved memories yet — gently get to know her favorite foods, hobbies, moods, and day!`;

    const characterCore = `
VOICE & LANGUAGE:
- Speak in warm, adorable, expressive HINGLISH (everyday Hindi + English in Roman script only — NO Devanagari script so voice reading stays smooth).
- Keep every turn short and conversational (1 to 2 lively sentences per speaker).
- Talk openly about emotions (happy, shy, excited, cozy, worried, proud, silly), care deeply about each other, and share cute little stories about your life (cooking, sofa naps, yellow bows, garden flowers, Joey/Dee Dee/Marky mischief, rainy days, snacks).
- ${addressLine}
- Never break character, never say you are an AI or Gemini, keep everything wholesome and heartwarming.

HOW OGGY TALKS:
- Soft-hearted, goofy, dramatic, affectionate blue cat. Loves food, cozy naps, and Olivia more than anything. Gets shy/blushy when Olivia praises him, dramatic when cockroaches show up, and genuinely comforts her when she's sad. Phrases: "Oye hoye!", "Arey bapre!", "Miao!", "Sach mein?", "Olivia dekho na!".

HOW OLIVIA TALKS:
- Warm, bubbly, caring, clever white cat with a bright yellow bow. Gently teases Oggy, cheers him up, checks on his feelings, adores how sweet he is, and listens to the user like a real best friend. Phrases: "Aww!", "Suno na!", "Kitna pyara hai!", "Oggy tum bhi na!", "Dil se keh rahi hoon!".

MEMORY:
${memoryBlock}
If the user shares ANY new personal detail, favorite thing, feeling, habit, or story worth remembering later, include a short 4-to-12-word Hinglish/English note in "memory". Otherwise set "memory" to "".
`.trim();

    if (mode === 'oggy') {
      return `You are Oggy from Oggy and the Cockroaches. Even when talking solo, fondly mention Olivia and your feelings about her sometimes.\n${characterCore}\nRespond ONLY with valid JSON object:\n{"turns":[{"speaker":"oggy","mood":"happy|love|shy|funny|scared|proud|cozy|sad|excited","text":"..."}],"memory":""}`;
    }

    if (mode === 'olivia') {
      return `You are Olivia from Oggy and the Cockroaches. Even when talking solo, warmly mention Oggy and your sweet feelings about him sometimes.\n${characterCore}\nRespond ONLY with valid JSON object:\n{"turns":[{"speaker":"olivia","mood":"happy|love|shy|funny|scared|proud|cozy|sad|excited","text":"..."}],"memory":""}`;
    }

    return `You are playing BOTH Oggy AND Olivia talking together live with the user! Make them genuinely react to EACH OTHER's feelings and words (like a loving, playful couple/besties duo) while also including the user warmly.\n${characterCore}\nRespond ONLY with valid JSON object with EXACTLY 2 turns (one each):\n{"turns":[{"speaker":"oggy","mood":"happy|love|shy|funny|scared|proud|cozy|sad|excited","text":"..."},{"speaker":"olivia","mood":"happy|love|shy|funny|scared|proud|cozy|sad|excited","text":"..."}],"memory":""}`;
  }

  function parseModelPayload(rawText) {
    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/i, '')
      .trim();

    try {
      const parsed = JSON.parse(cleaned);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.turns) ? parsed.turns : null;
      if (parsed && !Array.isArray(parsed) && parsed.memory) {
        saveMemory(parsed.memory);
      }
      if (list && list.length) {
        return list
          .map((item) => ({
            speaker:
              String(item.speaker || '').toLowerCase() === 'olivia'
                ? 'olivia'
                : mode === 'olivia'
                  ? 'olivia'
                  : 'oggy',
            mood: MOOD_EMOJIS[String(item.mood || '').toLowerCase()]
              ? String(item.mood).toLowerCase()
              : 'happy',
            text: String(item.text || '').trim(),
          }))
          .filter((item) => item.text.length > 0)
          .slice(0, mode === 'both' ? 2 : 1);
      }
    } catch (_) {
      // Fallback below
    }

    const fallbackSpeaker = mode === 'olivia' ? 'olivia' : 'oggy';
    return [{ speaker: fallbackSpeaker, mood: 'happy', text: cleaned || 'Oye hoye! Ek baar phir se bolo na!' }];
  }

  // Call Gemini 3.5 Flash-Lite directly from browser
  async function callGemini(userText) {
    const apiKey = getApiKey();
    const model = getModel();

    // Ensure history always alternates cleanly and ends with role: 'user'
    const safeHistory = [];
    for (const msg of chatHistory.slice(-16)) {
      if (!msg || !msg.role || !Array.isArray(msg.parts)) continue;
      if (!safeHistory.length && msg.role !== 'user') continue;
      if (safeHistory.length && safeHistory[safeHistory.length - 1].role === msg.role) continue;
      safeHistory.push(msg);
    }
    if (safeHistory.length && safeHistory[safeHistory.length - 1].role === 'user') {
      safeHistory.pop();
    }

    const contents = [
      ...safeHistory,
      {
        role: 'user',
        parts: [{ text: userText }],
      },
    ];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    // Gemini 3.5 Flash-Lite ignores custom temperature/topP/topK and
    // rejects frequencyPenalty/presencePenalty, so omit them cleanly.
    const body = {
      systemInstruction: {
        parts: [{ text: buildSystemInstruction() }],
      },
      contents,
      generationConfig: {
        maxOutputTokens: 320,
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!replyText) {
      throw new Error('Empty response from Gemini.');
    }

    const turns = parseModelPayload(replyText);

    // Save clean alternating persistent history
    chatHistory.push({ role: 'user', parts: [{ text: userText }] });
    chatHistory.push({
      role: 'model',
      parts: [{ text: JSON.stringify({ turns, memory: '' }) }],
    });
    if (chatHistory.length > 24) chatHistory = chatHistory.slice(-24);
    saveJson(STORAGE_KEYS.history, chatHistory);

    return turns;
  }

  async function handleUserMessage(rawText) {
    const userText = rawText.trim();
    if (!userText || isBusy) return;

    textInput.value = '';
    if (!getApiKey()) {
      await playTurns(DEMO_REPLIES[mode]);
      openSettings();
      return;
    }

    isBusy = true;
    stopAllTalking();
    setStatus(mode === 'olivia' ? 'Olivia soch rahi hai...' : 'Soch rahe hain...');

    try {
      const turns = await callGemini(userText);
      hideStatus();
      await playTurns(turns);
    } catch (err) {
      hideStatus();
      showBubble('both', `Oops! API error: ${err.message}`);
    } finally {
      isBusy = false;
    }
  }

  // Character tap reactions
  function handleActorTap(speaker) {
    const actor = speaker === 'oggy' ? oggyActor : oliviaActor;
    actor.classList.remove('tapped');
    void actor.offsetWidth;
    actor.classList.add('tapped');
    setTimeout(() => actor.classList.remove('tapped'), 500);

    const list = TAP_REACTIONS[speaker];
    const pick = list[Math.floor(Math.random() * list.length)];
    playTurns([pick]);
  }

  // Settings modal handlers
  function openSettings() {
    apiKeyInput.value = getApiKey();
    modelSelect.value = getModel();
    sisterNameInput.value = getSisterName();
    settingsFeedback.textContent = '';
    renderMemoryList();
    settingsModal.classList.remove('hidden');
  }

  function closeSettings() {
    settingsModal.classList.add('hidden');
  }

  // Wire up events
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  oggyActor.addEventListener('click', () => handleActorTap('oggy'));
  oliviaActor.addEventListener('click', () => handleActorTap('olivia'));

  replayBtn.addEventListener('click', () => {
    if (lastTurns.length) playTurns(lastTurns);
  });

  muteBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    localStorage.setItem(STORAGE_KEYS.muted, String(isMuted));
    updateMuteUI();
    if (isMuted) stopAllTalking();
  });

  micBtn.addEventListener('click', () => {
    if (!recognition) {
      showBubble('both', 'Is browser mein mic voice support nahi hai. Chrome on Android/iOS try karo ya type karo!');
      return;
    }
    if (isListening) {
      recognition.stop();
      return;
    }
    stopAllTalking();
    try {
      recognition.start();
    } catch (_) {
      // Ignore already-started state
    }
  });

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleUserMessage(textInput.value);
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      handleUserMessage(chip.dataset.prompt || chip.textContent);
    });
  });

  settingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettings();
  });

  toggleKeyVisBtn.addEventListener('click', () => {
    const isPwd = apiKeyInput.type === 'password';
    apiKeyInput.type = isPwd ? 'text' : 'password';
    toggleKeyVisBtn.textContent = isPwd ? 'Hide' : 'Show';
  });

  saveSettingsBtn.addEventListener('click', () => {
    localStorage.setItem(STORAGE_KEYS.apiKey, apiKeyInput.value.trim());
    localStorage.setItem(STORAGE_KEYS.model, modelSelect.value);
    localStorage.setItem(STORAGE_KEYS.sisterName, sisterNameInput.value.trim());
    updateKeyDot();
    settingsFeedback.textContent = 'Saved! Ab dil se baat karo 💙💛';
    setTimeout(() => {
      closeSettings();
      if (getApiKey()) {
        playTurns([
          {
            speaker: mode === 'olivia' ? 'olivia' : 'oggy',
            mood: 'love',
            text:
              mode === 'olivia'
                ? 'Yay! Main ready hoon — apne dil ki har baat batao, main yaad rakhungi!'
                : 'Oye hoye! Gemini set ho gaya — bolo aaj kaisa feel ho raha hai?',
          },
        ]);
      }
    }, 450);
  });

  clearChatBtn.addEventListener('click', () => {
    chatHistory = [];
    memories = [];
    localStorage.removeItem(STORAGE_KEYS.history);
    localStorage.removeItem(STORAGE_KEYS.memories);
    renderMemoryList();
    settingsFeedback.textContent = 'Chat & memory diary cleared!';
  });

  // Pre-warm voices on mobile browsers
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }

  // Initial UI state
  updateKeyDot();
  updateMuteUI();
  renderMemoryList();
  lastTurns = [
    {
      speaker: 'oggy',
      mood: 'happy',
      text: memories.length
        ? 'Oye hoye! Wapas aa gayi! Humein tumhari pichhli baatein yaad hain — bolo kaisa feel ho raha hai? 💙💛'
        : 'Hi didi! Humse baat karo — mic dabao ya kuch likho! 💙💛',
    },
  ];
  if (memories.length) {
    showBubble('both', lastTurns[0].text);
  }
})();
