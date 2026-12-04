import type { MessageKey } from './en';

/** Textes de l'interface en français. Mêmes clés que `en.ts` (vérifié par les tests). */
export const fr: Record<MessageKey, string> = {
  'nav.home': 'LinguaLife',
  'nav.signIn': 'Bienvenue',
  'nav.onboarding': 'Premiers pas',
  'nav.speak': 'Parler',
  'nav.companion': 'Compagnon',
  'nav.text': 'Pratique écrite',
  'nav.topics': 'Mes sujets',
  'nav.settings': 'Réglages',

  'common.tryAgain': 'Réessayer',
  'common.cancel': 'Annuler',
  'common.delete': 'Supprimer',
  'common.language': "Langue de l'application",
  'common.languageDevice': 'Réglage du téléphone',

  'error.generic': 'Un problème est survenu. Veuillez réessayer.',
  'error.network': 'Impossible de joindre le serveur. Vérifiez votre connexion.',
  'error.dailyLimit': "Vous avez atteint la limite de pratique d'aujourd'hui. Revenez demain !",
  'error.concurrent':
    'Une conversation est déjà ouverte. Terminez-la avant d’en commencer une nouvelle.',
  'error.voiceUnavailable':
    'La pratique orale est momentanément indisponible. Vous pouvez pratiquer par écrit.',
  'error.ageRestricted': "Cette expérience n'est pas encore disponible pour votre tranche d'âge.",
  'error.rateLimited': 'Trop de tentatives. Patientez un instant.',
  'error.unauthorized': 'Veuillez vous reconnecter.',
  'error.consent': 'Veuillez accepter les conditions pour continuer.',
  'error.invalid': 'Des informations manquent ou sont invalides.',
  'error.topicRejected':
    "Ce sujet n'est pas autorisé. Choisissez un sujet sans violence, sans contenu sexuel ni autre thème inapproprié.",
  'error.topicLimit': "Vous pouvez enregistrer jusqu'à 20 sujets. Supprimez-en un pour en ajouter.",

  'home.hi': 'Bonjour {name} !',
  'home.tagline': 'Parler. Apprendre. Maîtriser.',
  'home.companionTitle': 'Mode compagnon',
  'home.companionBody':
    'Occupé au travail ou au volant ? Un seul appui et votre partenaire discute avec vous, mains libres. Dites « stop » pour arrêter.',
  'home.startCompanion': 'Lancer le compagnon',
  'home.myTopics': 'Mes sujets',
  'home.speakTitle': 'LinguaLife Speak',
  'home.speakBody':
    'Pratiquez l’anglais à l’oral avec un partenaire IA patient. Les erreurs sont les bienvenues.',
  'home.minutesLeft': "Il vous reste {minutes} min de pratique orale aujourd'hui",
  'home.noMinutesLeft':
    "La pratique orale d'aujourd'hui est épuisée. La pratique écrite reste disponible.",
  'home.startTalking': 'Commencer à parler',
  'home.practiseText': 'Pratiquer par écrit',
  'home.settings': 'Réglages',

  'signIn.titleUp': 'Créez votre compte',
  'signIn.titleIn': 'Bon retour',
  'signIn.tagline': 'Parlez naturellement. Pratiquez avec assurance. Apprenez avec LinguaLife.',
  'signIn.name': 'Nom',
  'signIn.email': 'Adresse e-mail',
  'signIn.password': 'Mot de passe (10 caractères ou plus)',
  'signIn.create': 'Créer le compte',
  'signIn.signIn': 'Se connecter',
  'signIn.haveAccount': "J'ai déjà un compte",
  'signIn.newAccount': 'Créer un nouveau compte',
  'signIn.failed': 'Connexion impossible. Vérifiez votre e-mail et votre mot de passe.',

  'onb.title': 'Préparons votre pratique',
  'onb.name': 'Comment votre partenaire doit-il vous appeler ?',
  'onb.native': 'Votre langue maternelle',
  'onb.level': "Votre niveau d'anglais (une estimation suffit)",
  'onb.goal': 'Votre objectif',
  'onb.level.pre_a1': 'Grand débutant',
  'onb.goal.practice_speaking': 'Parler avec assurance',
  'onb.goal.professional_english': 'Anglais pour le travail',
  'onb.goal.learn_language': 'Apprendre la langue',
  'onb.adult': "J'ai 18 ans ou plus.",
  'onb.adultNote':
    "LinguaLife est pour l'instant réservé aux adultes. Des expériences pour les adolescents et les enfants arriveront plus tard, avec un contrôle parental.",
  'onb.terms': "J'accepte les conditions d'utilisation et la politique de confidentialité.",
  'onb.ai':
    "J'accepte que ma voix et mes messages soient traités par des fournisseurs d'IA pour faire fonctionner mes conversations. Les enregistrements ne sont pas conservés, et les transcriptions sont désactivées sauf si je les active.",
  'onb.aiNote':
    'Vous parlez avec une IA, pas avec un humain. Elle peut se tromper et ne donne pas de conseils médicaux, juridiques ou financiers.',
  'onb.continue': 'Continuer',

  'talk.simulation':
    'Mode simulation (développement uniquement) : aucune vraie voix IA n’est connectée.',
  'talk.intro':
    'Parlez de tout : votre journée, vos projets, vos centres d’intérêt. Votre partenaire parle lentement si besoin et vous aide doucement avec vos erreurs.',
  'talk.aiNotice': "Vous parlez avec une IA. L'audio n'est pas enregistré.",
  'talk.start': 'Commencer la conversation',
  'talk.textInstead': 'Pratiquer plutôt par écrit',
  'talk.companionStarting': 'Démarrage de votre compagnon…',
  'talk.companionReady': 'Votre compagnon est prêt quand vous l’êtes.',
  'talk.startCompanion': 'Lancer le compagnon',
  'talk.listening': 'Je vous écoute…',
  'talk.speaking': 'Je parle…',
  'talk.micOff': 'Micro coupé',
  'talk.yourTurn': 'À vous — parlez quand vous voulez',
  'talk.timeLeft': 'Il reste {time} dans cette session',
  'talk.companionHint':
    "Dites « stop » ou « bye » pour arrêter. Si vous conduisez, gardez les yeux sur la route : vous n'avez jamais besoin de regarder ou de toucher l'écran.",
  'talk.you': 'Vous : {text}',
  'talk.mute': 'Couper le micro',
  'talk.unmute': 'Activer le micro',
  'talk.stopAi': "Arrêter l'IA",
  'talk.end': 'Terminer la conversation',
  'talk.practised': 'Vous avez pratiqué pendant {time}.',
  'talk.timeLimit': 'Vous avez atteint la durée maximale de la session.',
  'talk.ended': 'Session terminée.',
  'talk.endedWithError': 'Session terminée. ({error})',
  'talk.again': 'Parler encore',
  'talk.report': 'Signaler un problème avec cette conversation',
  'talk.reported': 'Merci, votre signalement a été envoyé.',
  'talk.home': "Retour à l'accueil",
  'talk.connectionLost': 'La connexion a été perdue.',
  'talk.connectFailed': 'Impossible de connecter le micro ou le service vocal. Veuillez réessayer.',
  'talk.providerError': 'Le service vocal a signalé un problème.',

  'text.empty':
    'Dites bonjour ! Écrivez en anglais — si vous bloquez, vous pouvez écrire dans votre langue.',
  'text.placeholder': 'Écrivez votre message',
  'text.send': 'Envoyer',

  'topics.title': 'Mes sujets',
  'topics.intro':
    'Ajoutez les sujets que vous voulez pratiquer : votre métier, un voyage, un loisir, un entretien… Votre compagnon les abordera. Les sujets violents, sexuels, haineux ou inappropriés ne sont pas acceptés.',
  'topics.topic': 'Sujet',
  'topics.topicPlaceholder': 'ex. Parler aux clients au travail',
  'topics.details': 'Détails (facultatif) : mots ou situations à pratiquer',
  'topics.detailsPlaceholder': "ex. accueillir les clients, expliquer les prix, s'excuser",
  'topics.add': 'Ajouter le sujet',
  'topics.saved':
    'Sujet enregistré. Votre compagnon l’utilisera dans votre prochaine conversation.',
  'topics.none': 'Aucun sujet pour le moment.',
  'topics.deleteLabel': 'Supprimer le sujet {title}',

  'settings.title': 'Réglages',
  'settings.correction': 'Comment votre partenaire doit-il vous corriger ?',
  'settings.correction.conversation_only': 'Juste discuter',
  'settings.correction.gentle': 'En douceur',
  'settings.correction.balanced': 'Équilibré',
  'settings.correction.intensive': 'Corrigez-moi beaucoup',
  'settings.speed': "Vitesse de parole de l'IA",
  'settings.speed.slow': 'Plus lent',
  'settings.speed.normal': 'Normal',
  'settings.speed.fast': 'Plus rapide',
  'settings.subtitles': 'Afficher les sous-titres',
  'settings.transcripts': 'Conserver les transcriptions écrites de mes conversations orales',
  'settings.privacy':
    "L'audio n'est jamais conservé. Les transcriptions sont désactivées par défaut.",
  'settings.signOut': 'Se déconnecter',
  'settings.delete': 'Supprimer mon compte',
  'settings.deleteTitle': 'Supprimer votre compte ?',
  'settings.deleteBody':
    'Cette action supprime définitivement votre compte, votre profil, vos réglages et vos transcriptions enregistrées.',
};
