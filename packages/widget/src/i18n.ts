/** Localizable UI strings. Add a locale by extending {@link LOCALES}. */
export interface Strings {
  open: string;
  close: string;
  send: string;
  inputAria: string;
  typing: string;
  sources: string;
  offline: string;
  reconnecting: string;
  retry: string;
  errorGeneric: string;
  poweredBy: string;
  minimize: string;
  attach: string;
}

const EN: Strings = {
  open: 'Open chat',
  close: 'Close chat',
  send: 'Send message',
  inputAria: 'Type your message',
  typing: 'Assistant is typing…',
  sources: 'Sources',
  offline: "You're offline. Messages will send when you reconnect.",
  reconnecting: 'Reconnecting…',
  retry: 'Retry',
  errorGeneric: 'Something went wrong. Please try again.',
  poweredBy: 'Powered by ChatBot Pro',
  minimize: 'Minimize',
  attach: 'Attach a file',
};

const LOCALES: Record<string, Partial<Strings>> = {
  en: EN,
  es: {
    open: 'Abrir chat',
    close: 'Cerrar chat',
    send: 'Enviar mensaje',
    inputAria: 'Escribe tu mensaje',
    typing: 'El asistente está escribiendo…',
    sources: 'Fuentes',
    offline: 'Estás sin conexión. Los mensajes se enviarán al reconectar.',
    reconnecting: 'Reconectando…',
    retry: 'Reintentar',
    errorGeneric: 'Algo salió mal. Inténtalo de nuevo.',
    poweredBy: 'Con tecnología de ChatBot Pro',
    minimize: 'Minimizar',
    attach: 'Adjuntar un archivo',
  },
  fr: {
    open: 'Ouvrir le chat',
    close: 'Fermer le chat',
    send: 'Envoyer le message',
    inputAria: 'Saisissez votre message',
    typing: "L'assistant écrit…",
    sources: 'Sources',
    offline: 'Vous êtes hors ligne. Les messages seront envoyés à la reconnexion.',
    reconnecting: 'Reconnexion…',
    retry: 'Réessayer',
    errorGeneric: "Une erreur s'est produite. Veuillez réessayer.",
    poweredBy: 'Propulsé par ChatBot Pro',
    minimize: 'Réduire',
    attach: 'Joindre un fichier',
  },
  de: {
    open: 'Chat öffnen',
    close: 'Chat schließen',
    send: 'Nachricht senden',
    inputAria: 'Geben Sie Ihre Nachricht ein',
    typing: 'Assistent schreibt…',
    sources: 'Quellen',
    offline: 'Sie sind offline. Nachrichten werden gesendet, sobald Sie wieder online sind.',
    reconnecting: 'Wiederverbindung…',
    retry: 'Erneut versuchen',
    errorGeneric: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
    poweredBy: 'Bereitgestellt von ChatBot Pro',
    minimize: 'Minimieren',
    attach: 'Datei anhängen',
  },
};

/** Resolve strings for a locale, falling back to the base language then English. */
export function strings(locale: string): Strings {
  const lang = locale.toLowerCase().split('-')[0] ?? 'en';
  return { ...EN, ...(LOCALES[lang] ?? {}) };
}
