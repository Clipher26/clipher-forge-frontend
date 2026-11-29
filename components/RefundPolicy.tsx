import React from 'react';

interface PolicyViewProps {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}

const PolicyShell: React.FC<PolicyViewProps> = ({ title, onBack, children }) => (
  <div className="flex flex-col h-[100dvh] min-h-0 bg-white max-w-md mx-auto">
    <header className="bg-primary h-[calc(3rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center px-4 justify-between sticky top-0 z-50">
      <button onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center text-white text-xl hover:opacity-80 transition-opacity">
        <i className="fa-solid fa-arrow-left"></i>
      </button>
      <h1 className="min-w-0 break-words text-white font-bold text-sm uppercase italic">{title}</h1>
      <div className="w-11"></div>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-sm text-gray-700 space-y-4 break-words">
      {children}
    </div>
  </div>
);

const RefundPolicy: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <PolicyShell title="Refund Policy" onBack={onBack}>
    <p>ClipherForge Exchange does not offer refunds on deposits under normal circumstances.</p>
    <p>Exceptions: deposits made through illegal measures will be refunded to the corresponding source accounts; or where a user has placed insurance covering the loss, the insured amount may be refunded per the insurance terms.</p>
    <p>All refund requests are reviewed case by case. Contact support for assistance.</p>
  </PolicyShell>
);

export default RefundPolicy;