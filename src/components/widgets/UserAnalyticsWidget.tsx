import React, { useState } from 'react';
import { UserAnalytics, WidgetConfig } from '../../types/dashboard.js';
import { Users, Globe2, Smartphone, Laptop, Compass, TrendingUp } from 'lucide-react';

interface UserAnalyticsWidgetProps {
  analytics: UserAnalytics;
  config: WidgetConfig;
}

export const UserAnalyticsWidget: React.FC<UserAnalyticsWidgetProps> = ({ analytics, config }) => {
  const [subTab, setSubTab] = useState<'endpoints' | 'geo' | 'devices'>('endpoints');

  return (
    <div className="flex flex-col space-y-3">
      {/* Top Counters */}
      <div className="grid grid-cols-4 gap-2 pb-2 border-b border-slate-800">
        <div className="p-2 rounded-lg bg-slate-800/50">
          <div className="flex items-center text-emerald-400 text-xs font-medium space-x-1">
            <Users className="w-3.5 h-3.5" />
            <span>Active Now</span>
          </div>
          <div className="text-xl font-bold font-mono text-slate-100 mt-1">
            {analytics.activeUsersNow.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-500 flex items-center mt-0.5">
            <TrendingUp className="w-2.5 h-2.5 mr-0.5" /> +14.2% vs 1h
          </div>
        </div>

        <div className="p-2 rounded-lg bg-slate-800/50">
          <div className="text-slate-400 text-xs font-medium">Today's Sessions</div>
          <div className="text-xl font-bold font-mono text-slate-100 mt-1">
            {analytics.totalSessionsToday.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500">24h rolling</div>
        </div>

        <div className="p-2 rounded-lg bg-slate-800/50">
          <div className="text-slate-400 text-xs font-medium">Avg Duration</div>
          <div className="text-xl font-bold font-mono text-cyan-400 mt-1">
            {Math.floor(analytics.avgSessionDurationSec / 60)}m {analytics.avgSessionDurationSec % 60}s
          </div>
          <div className="text-[10px] text-slate-500">Per visitor</div>
        </div>

        <div className="p-2 rounded-lg bg-slate-800/50">
          <div className="text-slate-400 text-xs font-medium">Bounce Rate</div>
          <div className="text-xl font-bold font-mono text-purple-400 mt-1">
            {analytics.bounceRatePercent}%
          </div>
          <div className="text-[10px] text-emerald-500">-2.1% lower</div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-800 text-xs">
        <button
          onClick={() => setSubTab('endpoints')}
          className={`pb-1.5 px-1 font-medium transition-colors border-b-2 ${
            subTab === 'endpoints'
              ? 'border-cyan-400 text-cyan-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Top Endpoints
        </button>
        <button
          onClick={() => setSubTab('geo')}
          className={`pb-1.5 px-1 font-medium transition-colors border-b-2 ${
            subTab === 'geo'
              ? 'border-cyan-400 text-cyan-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Geo Traffic
        </button>
        <button
          onClick={() => setSubTab('devices')}
          className={`pb-1.5 px-1 font-medium transition-colors border-b-2 ${
            subTab === 'devices'
              ? 'border-cyan-400 text-cyan-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Devices & Tech
        </button>
      </div>

      {/* Content for sub-tab */}
      <div className="min-h-[140px] max-h-[220px] overflow-y-auto pr-1">
        {subTab === 'endpoints' && (
          <div className="space-y-1.5 font-mono text-xs">
            {analytics.topEndpoints.map((ep, i) => (
              <div key={i} className="flex items-center justify-between p-1.5 rounded bg-slate-800/40 hover:bg-slate-800/80 transition-colors">
                <span className="text-slate-300 font-semibold truncate max-w-[210px] text-[11px]">
                  {ep.path}
                </span>
                <div className="flex items-center space-x-3 text-[11px]">
                  <span className="text-cyan-400">{ep.callsPerSec} rps</span>
                  <span className="text-slate-400">{ep.latencyMs}ms</span>
                  <span className={ep.errorRate > 0.3 ? 'text-rose-400' : 'text-emerald-400'}>
                    {ep.errorRate}% err
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {subTab === 'geo' && (
          <div className="space-y-1.5">
            {analytics.geoTraffic.slice(0, 5).map((geo, i) => (
              <div key={i} className="flex flex-col space-y-0.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-300 flex items-center space-x-1.5">
                    <span className="font-bold text-slate-400 text-[10px] bg-slate-800 px-1 rounded">
                      {geo.code}
                    </span>
                    <span>{geo.country}</span>
                  </span>
                  <span className="text-slate-200 font-semibold">
                    {geo.percentage}% ({geo.requests.toLocaleString()})
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-500 rounded-full"
                    style={{ width: `${geo.percentage * 2}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {subTab === 'devices' && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">Platforms</span>
              {analytics.devices.map((d, i) => (
                <div key={i} className="flex items-center justify-between p-1.5 rounded bg-slate-800/40">
                  <span className="text-slate-300 truncate">{d.type}</span>
                  <span className="text-purple-400 font-bold font-mono">{d.percentage}%</span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">Browsers</span>
              {analytics.browsers.map((b, i) => (
                <div key={i} className="flex items-center justify-between p-1.5 rounded bg-slate-800/40">
                  <span className="text-slate-300 truncate">{b.name}</span>
                  <span className="text-cyan-400 font-bold font-mono">{b.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
