/// <reference types="vite/client" />

interface ClaudeDownloads {
  save: (file: { filename: string; data: BlobPart }) => Promise<void>;
}

interface Window {
  /** Есть, только когда страница открыта как артефакт Claude */
  claude?: {
    use?: (capability: 'downloads') => Promise<ClaudeDownloads>;
    hot?: {
      data?: unknown;
      snapshot?: (read: () => unknown) => void;
      ready?: (start: (data?: unknown) => void) => void;
    };
  };
}
