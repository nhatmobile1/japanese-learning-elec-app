export {};

declare global {
  interface Window {
    desktop?: {
      onMenuAction: (cb: (id: string) => void) => void;
      openExternal: (url: string) => void;
      setAppearance: (mode: 'system' | 'light' | 'dark') => void;
      retry: () => void;
    };
  }
}
