/** English interface strings. Every key must also exist in `fr.ts` (checked by tests). */
export const en = {
  // Navigation titles
  'nav.home': 'LinguaLife',
  'nav.signIn': 'Welcome',
  'nav.onboarding': 'Get started',
  'nav.speak': 'Speak',
  'nav.companion': 'Companion',
  'nav.text': 'Text practice',
  'nav.topics': 'My topics',
  'nav.settings': 'Settings',

  // Common
  'common.tryAgain': 'Try again',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.language': 'App language',
  'common.languageDevice': 'Phone setting',

  // Errors
  'error.generic': 'Something went wrong. Please try again.',
  'error.network': 'Cannot reach the server. Check your connection.',
  'error.dailyLimit': "You've reached today's practice limit. Come back tomorrow!",
  'error.concurrent': 'You already have a conversation open. End it before starting a new one.',
  'error.voiceUnavailable':
    'Voice practice is temporarily unavailable. You can still practise by text.',
  'error.ageRestricted': 'This experience is not yet available for your age group.',
  'error.rateLimited': 'Too many attempts. Please wait a moment.',
  'error.unauthorized': 'Please sign in again.',
  'error.consent': 'Please accept the terms to continue.',
  'error.invalid': 'Some information is missing or invalid.',
  'error.topicRejected':
    'This topic is not allowed. Please choose a subject without violence, sexual content or other unsafe themes.',
  'error.topicLimit': 'You can save up to 20 topics. Delete one to add another.',

  // Home
  'home.hi': 'Hi {name}!',
  'home.tagline': 'Talk. Learn. Master.',
  'home.companionTitle': 'Companion mode',
  'home.companionBody':
    'Busy working or driving? One tap and your partner starts talking with you, hands-free. Say “stop” to end.',
  'home.startCompanion': 'Start companion',
  'home.myTopics': 'My topics',
  'home.speakTitle': 'LinguaLife Speak',
  'home.speakBody': 'Practise speaking English with a patient AI partner. Mistakes are welcome.',
  'home.minutesLeft': '{minutes} min of voice practice left today',
  'home.noMinutesLeft': "Today's voice practice is used up. Text practice is still available.",
  'home.startTalking': 'Start talking',
  'home.practiseText': 'Practise by text',
  'home.settings': 'Settings',

  // Sign in
  'signIn.titleUp': 'Create your account',
  'signIn.titleIn': 'Welcome back',
  'signIn.tagline': 'Speak naturally. Practise confidently. Learn with LinguaLife.',
  'signIn.name': 'Name',
  'signIn.email': 'Email',
  'signIn.password': 'Password (10+ characters)',
  'signIn.create': 'Create account',
  'signIn.signIn': 'Sign in',
  'signIn.haveAccount': 'I already have an account',
  'signIn.newAccount': 'Create a new account',
  'signIn.failed': 'Could not sign you in. Check your email and password.',

  // Onboarding
  'onb.title': "Let's set up your practice",
  'onb.name': 'What should your partner call you?',
  'onb.native': 'Your native language',
  'onb.level': 'Your English level (a guess is fine)',
  'onb.goal': 'Your goal',
  'onb.level.pre_a1': 'Total beginner',
  'onb.goal.practice_speaking': 'Speak with confidence',
  'onb.goal.professional_english': 'English for work',
  'onb.goal.learn_language': 'Learn the language',
  'onb.adult': 'I am 18 years old or older.',
  'onb.adultNote':
    'LinguaLife is currently available for adults only. Teen and child experiences will come later with parental controls.',
  'onb.terms': 'I accept the Terms of Use and the Privacy Policy.',
  'onb.ai':
    'I agree that my voice and messages are processed by AI providers to run my conversations. Recordings are not kept, and transcripts are off unless I turn them on.',
  'onb.aiNote':
    'You are talking with an AI, not a human. It can make mistakes and does not give medical, legal or financial advice.',
  'onb.continue': 'Continue',

  // Talk
  'talk.simulation': 'Simulation mode (development only): no real AI voice is connected.',
  'talk.intro':
    'Talk about anything: your day, your plans, your interests. Your partner speaks slowly when needed and helps gently with mistakes.',
  'talk.aiNotice': 'You are talking with an AI. Audio is not recorded.',
  'talk.start': 'Start conversation',
  'talk.textInstead': 'Practise by text instead',
  'talk.companionStarting': 'Starting your companion…',
  'talk.companionReady': 'Your companion is ready when you are.',
  'talk.startCompanion': 'Start companion',
  'talk.listening': 'Listening…',
  'talk.speaking': 'Speaking…',
  'talk.micOff': 'Microphone off',
  'talk.yourTurn': 'Your turn — speak whenever you like',
  'talk.timeLeft': '{time} left in this session',
  'talk.companionHint':
    'Say “stop” or “bye” to end. If you are driving, keep your eyes on the road: you never need to look at or touch the screen.',
  'talk.you': 'You: {text}',
  'talk.mute': 'Mute',
  'talk.unmute': 'Unmute',
  'talk.stopAi': 'Stop AI',
  'talk.end': 'End conversation',
  'talk.practised': 'You practised for {time}.',
  'talk.timeLimit': 'You reached the session time limit.',
  'talk.ended': 'Session ended.',
  'talk.endedWithError': 'Session ended. ({error})',
  'talk.again': 'Talk again',
  'talk.report': 'Report a problem with this conversation',
  'talk.reported': 'Thanks, your report was sent.',
  'talk.home': 'Back to home',
  'talk.connectionLost': 'The connection was lost.',
  'talk.connectFailed': 'Could not connect the microphone or the voice service. Please try again.',
  'talk.providerError': 'The voice service reported a problem.',

  // Text
  'text.empty':
    'Say hello! Write in English — if you get stuck, you can write in your own language.',
  'text.placeholder': 'Type your message',
  'text.send': 'Send',

  // Topics
  'topics.title': 'My topics',
  'topics.intro':
    'Add the subjects you want to practise: your job, a trip, a hobby, an interview… Your companion will bring them up. Violent, sexual, hateful or other unsafe subjects are not accepted.',
  'topics.topic': 'Topic',
  'topics.topicPlaceholder': 'e.g. Talking to customers at work',
  'topics.details': 'Details (optional): words or situations to practise',
  'topics.detailsPlaceholder': 'e.g. greeting customers, explaining prices, saying sorry',
  'topics.add': 'Add topic',
  'topics.saved': 'Topic saved. Your companion will use it in your next conversation.',
  'topics.none': 'No topics yet.',
  'topics.deleteLabel': 'Delete topic {title}',

  // Settings
  'settings.title': 'Settings',
  'settings.correction': 'How should your partner correct you?',
  'settings.correction.conversation_only': 'Just talk',
  'settings.correction.gentle': 'Gentle',
  'settings.correction.balanced': 'Balanced',
  'settings.correction.intensive': 'Correct me a lot',
  'settings.speed': 'Speaking speed',
  'settings.speed.slow': 'Slower',
  'settings.speed.normal': 'Normal',
  'settings.speed.fast': 'Faster',
  'settings.subtitles': 'Show subtitles',
  'settings.transcripts': 'Keep text transcripts of my voice conversations',
  'settings.privacy': 'Audio is never stored. Transcripts are off by default.',
  'settings.signOut': 'Sign out',
  'settings.delete': 'Delete my account',
  'settings.deleteTitle': 'Delete your account?',
  'settings.deleteBody':
    'This permanently deletes your account, profile, settings and any saved transcripts.',
} as const;

export type MessageKey = keyof typeof en;
