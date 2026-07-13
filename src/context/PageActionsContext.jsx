import { createContext, useContext, useState, useCallback } from 'react';

const PageActionsContext = createContext(null);

export function PageActionsProvider({ children }) {
  const [actions, setActions] = useState(null);

  const registerActions = useCallback((node) => {
    setActions(node);
  }, []);

  const clearActions = useCallback(() => {
    setActions(null);
  }, []);

  return (
    <PageActionsContext.Provider value={{ actions, registerActions, clearActions }}>
      {children}
    </PageActionsContext.Provider>
  );
}

export function usePageActions() {
  return useContext(PageActionsContext);
}
