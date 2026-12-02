import { createContext, useContext, useState, ReactNode } from 'react';

interface ReportModalData {
  isOpen: boolean;
  workId: string;
  workTitle: string;
  chapterId?: string;
}

interface ModalContextType {
  reportData: ReportModalData;
  openReport: (workId: string, workTitle: string, chapterId?: string) => void;
  closeReport: () => void;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export function ModalProvider({ children }: { children: ReactNode }) {
  const [reportData, setReportData] = useState<ReportModalData>({
    isOpen: false,
    workId: '',
    workTitle: '',
  });

  const openReport = (workId: string, workTitle: string, chapterId?: string) => {
    setReportData({ isOpen: true, workId, workTitle, chapterId });
  };

  const closeReport = () => setReportData((prev) => ({ ...prev, isOpen: false }));

  return (
    <ModalContext.Provider value={{ reportData, openReport, closeReport }}>
      {children}
    </ModalContext.Provider>
  );
}

export function useModals() {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error('useModals must be used within a ModalProvider');
  }
  return context;
}
