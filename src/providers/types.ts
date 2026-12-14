import type { ChatMessage, MoveClient, MoveRequest } from '../types/game';

export interface TestResult {
  ok: boolean;
  /** One short sentence for the user. */
  message: string;
}

/**
 * One adapter for one provider. The engine only ever sees `complete`,
 * which takes the messages it built and returns raw text.
 */
export interface ProviderClient extends MoveClient {
  readonly label: string;
  /** Send one tiny request and say what happened, in plain words. */
  testConnection(): Promise<TestResult>;
}

export interface BaseClientConfig {
  apiKey: string;
  model: string;
  temperature: number;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  /** True on the web target, where a blocked request looks like a network error. */
  browser?: boolean;
}

export type BuildRequest = (messages: ChatMessage[], request: MoveRequest) => string;
