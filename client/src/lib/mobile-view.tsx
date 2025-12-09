import { createContext, useContext, useState, useEffect } from "react";

interface MobileViewContextType {
  isMobileView: boolean;
  toggleMobileView: () => void;
  setMobileView: (value: boolean) => void;
}

const MobileViewContext = createContext<MobileViewContextType | undefined>(undefined);

export function MobileViewProvider({ children }: { children: React.ReactNode }) {
  const [isMobileView, setIsMobileView] = useState(() => {
    const saved = localStorage.getItem("mobileView");
    if (saved !== null) return JSON.parse(saved);
    return window.innerWidth < 768;
  });

  useEffect(() => {
    localStorage.setItem("mobileView", JSON.stringify(isMobileView));
  }, [isMobileView]);

  const toggleMobileView = () => setIsMobileView(!isMobileView);
  const setMobileView = (value: boolean) => setIsMobileView(value);

  return (
    <MobileViewContext.Provider value={{ isMobileView, toggleMobileView, setMobileView }}>
      {children}
    </MobileViewContext.Provider>
  );
}

export function useMobileView() {
  const context = useContext(MobileViewContext);
  if (context === undefined) {
    throw new Error("useMobileView must be used within a MobileViewProvider");
  }
  return context;
}
