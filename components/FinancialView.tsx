import React, { useState } from 'react';
import { TickerData } from '../types';

interface FinancialViewProps {
  tickers: TickerData[];
  onSelectCoin: (symbol: string) => void;
  onBack: () => void;
}

type FinancialTab = 'contracts' | 'usdc' | 'unified' | 'spot';

interface MarketRowProps {
  ticker: TickerData;
  quote: 'USDT' | 'USDC';
  description: string;
  actionLabel: 'Trade' | 'Buy';
  actionColor: string;
  quoteColor: string;
  onSelect: (symbol: string) => void;
}

const MarketRow: React.FC<MarketRowProps> = ({ ticker, quote, description, actionLabel, actionColor, quoteColor, onSelect }) => {
  const base = ticker.symbol.replace('USDT', '');
  const change = ((parseFloat(ticker.lastPrice) - parseFloat(ticker.prevPrice24h)) / parseFloat(ticker.prevPrice24h)) * 100;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-gray-50 px-3 py-3 hover:bg-gray-50 active:bg-gray-100 min-[420px]:grid-cols-[minmax(0,1fr)_80px_64px_56px] min-[420px]:gap-x-2 min-[420px]:px-4">
      <div className="order-1 flex min-w-0 items-center gap-2 min-[420px]:order-none">
        <img
          src={`https://assets.coincap.io/assets/icons/${base.toLowerCase()}@2x.png`}
          className="h-7 w-7 shrink-0 rounded-full"
          alt=""
          onError={(e) => (e.target as any).src = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><circle cx=%2250%22 cy=%2250%22 r=%2245%22 fill=%22%23d4af37%22/><text x=%2250%22 y=%2265%22 font-family=%22Arial%22 font-size=%2245%22 font-weight=%22900%22 fill=%22white%22 text-anchor=%22middle%22>CF</text></svg>'}
        />
        <div className="min-w-0">
          <p className="break-all text-xs font-black text-gray-800">{base}/<span className={quoteColor}>{quote}</span></p>
          <p className="text-[9px] font-bold uppercase text-gray-400">{description}</p>
        </div>
      </div>
      <div className="order-3 min-w-0 break-all text-right min-[420px]:order-none min-[420px]:w-20 min-[420px]:text-center">
        <span className="mr-1 text-[9px] font-bold uppercase text-gray-400 min-[420px]:hidden">Price</span>
        <span className="text-xs font-bold text-gray-800">{parseFloat(ticker.lastPrice).toFixed(2)}</span>
      </div>
      <div className="order-4 flex justify-end min-[420px]:order-none min-[420px]:w-16 min-[420px]:justify-center">
        <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-black ${change >= 0 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>
          {change.toFixed(2)}%
        </span>
      </div>
      <div className="order-2 col-start-2 row-start-1 justify-self-end min-[420px]:order-none min-[420px]:col-start-auto min-[420px]:row-start-auto min-[420px]:w-14">
        <button
          type="button"
          onClick={() => onSelect(ticker.symbol)}
          className={`min-h-11 w-full rounded-lg px-2 text-[10px] font-black uppercase text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${actionColor}`}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
};

const FinancialView: React.FC<FinancialViewProps> = ({ tickers, onSelectCoin, onBack }) => {
  const [activeTab, setActiveTab] = useState<FinancialTab>('contracts');

  const tabs: { id: FinancialTab; label: string; sublabel: string; icon: string; color: string }[] = [
    { id: 'contracts', label: 'Contracts', sublabel: 'Orders & Positions', icon: 'fa-file-contract', color: 'text-blue-500' },
    { id: 'usdc', label: 'USDC Contracts', sublabel: 'Trade', icon: 'fa-coins', color: 'text-green-500' },
    { id: 'unified', label: 'Unified Trading', sublabel: 'Trade', icon: 'fa-layer-group', color: 'text-purple-500' },
    { id: 'spot', label: 'SPOT', sublabel: 'Trade', icon: 'fa-bolt', color: 'text-primary' },
  ];

  const contractPairs = tickers.filter(t => ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','DOGEUSDT','ADAUSDT'].includes(t.symbol));
  const usdcPairs = tickers.filter(t => ['BTCUSDT','ETHUSDT','LTCUSDT','DOTUSDT'].includes(t.symbol));
  const unifiedPairs = tickers;
  const spotPairs = tickers.filter(t => ['BTCUSDT','ETHUSDT','BNBUSDT','TRXUSDT','LTCUSDT','EOSUSDT'].includes(t.symbol));

  const getPairs = () => {
    switch (activeTab) {
      case 'contracts': return contractPairs;
      case 'usdc': return usdcPairs;
      case 'unified': return unifiedPairs.slice(0, 12);
      case 'spot': return spotPairs;
    }
  };

  const activeConfig = tabs.find(tab => tab.id === activeTab)!;
  const bannerConfig = {
    contracts: { title: 'Contracts · Orders & Positions', description: 'Manage your open orders and active positions', container: 'bg-blue-50 border-blue-100', text: 'text-blue-700', subtext: 'text-blue-500', descriptionLabel: 'Perpetual', actionColor: 'bg-primary', quote: 'USDT' as const, quoteColor: 'text-gray-400', actionLabel: 'Trade' as const },
    usdc: { title: 'USDC Contracts · Trade', description: 'Trade perpetual contracts settled in USDC', container: 'bg-green-50 border-green-100', text: 'text-green-700', subtext: 'text-green-600', descriptionLabel: 'USDC-M', actionColor: 'bg-green-500', quote: 'USDC' as const, quoteColor: 'text-green-500', actionLabel: 'Trade' as const },
    unified: { title: 'Unified Trading · Trade', description: 'Unified margin account across all asset classes', container: 'bg-purple-50 border-purple-100', text: 'text-purple-700', subtext: 'text-purple-600', descriptionLabel: 'Unified', actionColor: 'bg-purple-500', quote: 'USDT' as const, quoteColor: 'text-gray-400', actionLabel: 'Trade' as const },
    spot: { title: 'SPOT · Trade', description: 'Buy and sell crypto at current market prices', container: 'bg-yellow-50 border-yellow-100', text: 'text-yellow-700', subtext: 'text-yellow-600', descriptionLabel: 'Spot', actionColor: 'bg-primary', quote: 'USDT' as const, quoteColor: 'text-gray-400', actionLabel: 'Buy' as const },
  }[activeTab];

  return (
    <div className="flex min-h-[100dvh] max-w-md mx-auto flex-col bg-white pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-50 flex h-12 items-center justify-between bg-primary px-4 shadow-sm">
        <button type="button" onClick={onBack} aria-label="Back" className="-ml-2 flex h-11 w-11 items-center justify-center text-xl text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
        </button>
        <h1 className="text-sm font-black uppercase italic tracking-tight text-white">Financial</h1>
        <div className="w-8" aria-hidden="true"></div>
      </header>

      <div className="sticky top-12 z-40 border-b border-gray-100 bg-white px-2 pt-3 shadow-sm sm:px-4">
        <div className="grid grid-cols-4 gap-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`flex min-w-0 flex-col items-center rounded-t-lg border-b-2 px-0.5 py-3 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
                activeTab === tab.id
                  ? 'border-primary bg-primary/5 text-primary'
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              <i className={`fa-solid ${tab.icon} mb-1 text-base ${activeTab === tab.id ? 'text-primary' : tab.color}`} aria-hidden="true"></i>
              <span className="text-center text-[8px] font-black uppercase leading-tight min-[360px]:text-[9px]">{tab.label}</span>
              <span className="text-center text-[7px] font-medium leading-tight text-gray-400 min-[360px]:text-[8px]">{tab.sublabel}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1">
        <div className={`border-b px-4 py-3 ${bannerConfig.container}`}>
          <div className="flex min-w-0 items-start gap-2">
            <i className={`fa-solid ${activeConfig.icon} mt-0.5 shrink-0 ${activeConfig.color}`} aria-hidden="true"></i>
            <div className="min-w-0">
              <p className={`break-words text-xs font-black uppercase tracking-wide ${bannerConfig.text}`}>{bannerConfig.title}</p>
              <p className={`mt-0.5 break-words text-[10px] ${bannerConfig.subtext}`}>{bannerConfig.description}</p>
            </div>
          </div>
        </div>
        <div className="hidden grid-cols-[minmax(0,1fr)_80px_64px_56px] gap-2 border-b border-gray-100 bg-gray-50 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 min-[420px]:grid">
          <span>Pair</span>
          <span className="text-center">Price</span>
          <span className="text-center">Change</span>
          <span className="text-right">Action</span>
        </div>
        {getPairs().map(ticker => (
          <MarketRow
            key={ticker.symbol}
            ticker={ticker}
            quote={bannerConfig.quote}
            description={bannerConfig.descriptionLabel}
            actionLabel={bannerConfig.actionLabel}
            actionColor={bannerConfig.actionColor}
            quoteColor={bannerConfig.quoteColor}
            onSelect={onSelectCoin}
          />
        ))}
      </div>
    </div>
  );
};

export default FinancialView;
