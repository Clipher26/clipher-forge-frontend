
import React from 'react';

interface AppDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AppDownloadModal: React.FC<AppDownloadModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 md:p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose}></div>
      
      <div className="relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#f8f9fa] shadow-2xl animate-in slide-in-from-bottom-8 duration-300 md:h-auto md:max-h-[90dvh] md:max-w-md md:rounded-3xl">
        <header className="flex min-h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center bg-primary px-4 pt-[env(safe-area-inset-top)] shadow-sm">
          <button type="button" onClick={onClose} aria-label="Close download center" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-white hover:opacity-80 transition-opacity">
            <i className="fa-solid fa-arrow-left text-xl" aria-hidden="true"></i>
          </button>
          <h2 className="ml-2 min-w-0 break-words text-white font-bold text-sm tracking-tight uppercase italic leading-tight">Download Center</h2>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="p-4 space-y-6 sm:p-8 sm:space-y-8">
            <div className="text-center">
              <h3 className="text-xl font-black text-gray-900 tracking-tight">Select Your Platform</h3>
              <p className="text-xs text-gray-500 mt-2">Get the native Clipher Forge experience</p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {/* Android Section */}
              <div className="bg-white border border-gray-100 rounded-3xl p-4 shadow-sm hover:border-primary transition-colors group sm:p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 shrink-0 rounded-2xl bg-green-500/10 flex items-center justify-center text-green-500 text-2xl">
                    <i className="fa-brands fa-android"></i>
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 break-words">Android App</h4>
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Direct APK Download</p>
                  </div>
                </div>
                <button 
                  onClick={() => window.open('/downloads/ClipherForge.apk', '_blank')}
                  className="w-full min-h-11 bg-green-500 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs active:scale-95 transition-all shadow-md shadow-green-500/20"
                >
                  Download APK
                </button>
              </div>

              {/* iOS Section */}
              <div className="bg-white border border-gray-100 rounded-3xl p-4 shadow-sm hover:border-primary transition-colors group sm:p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 shrink-0 rounded-2xl bg-gray-900/5 flex items-center justify-center text-gray-900 text-2xl">
                    <i className="fa-brands fa-apple"></i>
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 break-words">iOS Web App</h4>
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest break-words">Apple Wrapper Setup</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="p-4 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                    <p className="text-[10px] text-gray-600 font-bold leading-relaxed">
                      <i className="fa-solid fa-circle-info text-primary mr-1"></i>
                      To install on iPhone:
                    </p>
                    <ol className="text-[10px] text-gray-500 mt-2 space-y-1 ml-4 list-decimal font-medium">
                      <li>Tap the <i className="fa-solid fa-arrow-up-from-bracket"></i> Share button in Safari</li>
                      <li>Scroll down and tap <span className="text-gray-900 font-bold">"Add to Home Screen"</span></li>
                      <li>Tap <span className="text-primary font-bold">"Add"</span> in the top right corner</li>
                    </ol>
                  </div>
                  <button 
                    onClick={() => alert("Safari detected: Please use the 'Add to Home Screen' option in your browser menu to install the Clipher Forge wrapper.")}
                    className="w-full min-h-11 bg-gray-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs active:scale-95 transition-all shadow-md"
                  >
                    Install Guide
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 bg-primary/5 rounded-2xl border border-dashed border-primary/20">
              <p className="text-[9px] text-gray-600 font-bold leading-relaxed italic text-center">
                * Our Web-to-App wrapper ensures you stay connected to the real-time liquidity node without browser interruptions.
              </p>
            </div>
          </div>
        </div>

        <div className="shrink-0 bg-white px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-gray-50 sm:px-6 sm:pt-6 sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <button 
            type="button"
            onClick={onClose}
            className="w-full min-h-11 bg-primary text-white py-4 rounded-xl font-black uppercase tracking-widest active:scale-95 transition-all shadow-md"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};

export default AppDownloadModal;
