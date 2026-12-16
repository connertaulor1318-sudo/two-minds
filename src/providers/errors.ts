export type ProviderErrorKind =
  | 'auth'
  | 'model'
  | 'network'
  | 'browser'
  | 'rate'
  | 'server'
  | 'config'
  | 'parse';

/** Plain words for every failure. No key is ever asked for here. */
export const PLAIN_MESSAGES: Record<ProviderErrorKind, string> = {
  auth: 'The key was refused.',
  model: 'The model was not found. Check the model id.',
  network: 'No network. Check the connection.',
  browser: 'This provider blocks requests from a browser.',
  rate: 'The provider is busy. Try again in a moment.',
  server: 'The provider had a problem. Try again later.',
  config: 'The provider could not use that request. Check the model and the base URL.',
  parse: 'The provider sent a reply the app could not read.',
};

const FATAL_KINDS: ProviderErrorKind[] = ['auth', 'model', 'browser', 'config'];

/** An error from a provider, with a plain message for the user. */
export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;
  /** Extra detail from the provider, for a small second line. */
  readonly detail: string;

  constructor(kind: ProviderErrorKind, detail = '', message?: string) {
    super(message ?? PLAIN_MESSAGES[kind]);
    this.name = 'ProviderError';
    this.kind = kind;
    this.detail = detail;
  }

  /** A fatal error stops the game instead of retrying or falling back. */
  get fatal(): boolean {
    return FATAL_KINDS.includes(this.kind);
  }
}

export const missingKeyError = (): ProviderError =>
  new ProviderError('auth', 'No key for this provider.', 'Add a key in Settings → White mind.');
