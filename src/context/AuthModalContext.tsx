import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { Profile } from '../types/marketplace';

export interface AuthPromptOptions {
  title?: string;
  message?: string;
  returnTo?: string;
  defaultTab?: 'login' | 'register';
  onSuccess?: (user: Profile) => void;
}

interface AuthModalContextValue {
  isOpen: boolean;
  options: AuthPromptOptions;
  openAuthPrompt: (options?: AuthPromptOptions) => void;
  closeAuthPrompt: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<AuthPromptOptions>({});

  const openAuthPrompt = useCallback((nextOptions: AuthPromptOptions = {}) => {
    setOptions(nextOptions);
    setIsOpen(true);
  }, []);

  const closeAuthPrompt = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <AuthModalContext.Provider value={{ isOpen, options, openAuthPrompt, closeAuthPrompt }}>
      {children}
    </AuthModalContext.Provider>
  );
}

export function useAuthPrompt(): AuthModalContextValue {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error('useAuthPrompt must be used within AuthModalProvider');
  return ctx;
}
