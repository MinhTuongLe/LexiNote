import React, { useState } from 'react';
import { Globe, Languages } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from '@/components/ui/Toast';
import { dashboardApi } from '@/store/api/dashboardApi';

interface EnvironmentSettings {
  lang: 'EN' | 'VN';
  toggles: {
    density: boolean;
    sync: boolean;
  };
}

const defaultSettings: EnvironmentSettings = {
  lang: 'EN',
  toggles: { density: false, sync: true },
};

const readSettings = (): EnvironmentSettings => {
  try {
    const stored = localStorage.getItem('lexi_settings');
    if (!stored) return defaultSettings;
    const parsed = JSON.parse(stored) as Partial<EnvironmentSettings>;
    return {
      lang: parsed.lang === 'VN' ? 'VN' : 'EN',
      toggles: {
        density: Boolean(parsed.toggles?.density),
        sync: parsed.toggles?.sync !== false,
      },
    };
  } catch {
    return defaultSettings;
  }
};

const SettingsPage: React.FC = () => {
  const { toast } = useToast();
  const dispatch = useDispatch();
  const [savedSettings, setSavedSettings] = useState<EnvironmentSettings>(readSettings);
  const [lang, setLang] = useState<'EN' | 'VN'>(savedSettings.lang);
  const [toggles, setToggles] = useState(savedSettings.toggles);

  const isDirty =
    lang !== savedSettings.lang ||
    toggles.density !== savedSettings.toggles.density ||
    toggles.sync !== savedSettings.toggles.sync;

  const handleToggle = (key: keyof typeof toggles) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = () => {
    const langChanged = lang !== savedSettings.lang;
    const nextSettings: EnvironmentSettings = { lang, toggles };
    localStorage.setItem('lexi_settings', JSON.stringify(nextSettings));
    setSavedSettings(nextSettings);
    window.dispatchEvent(new Event('lexi-settings-changed'));
    if (langChanged) {
      dispatch(
        dashboardApi.util.invalidateTags([
          'Stats',
          'Users',
          'Words',
          'Config',
          'Admin',
          'AuditLogs',
          'Health',
          'Decks',
        ])
      );
    }
    toast.success('Settings Saved', 'Local environment preferences applied across the dashboard.');
  };

  const handleDiscard = () => {
    setLang(savedSettings.lang);
    setToggles(savedSettings.toggles);
    toast.info('Changes Discarded', 'Unsaved environment changes were reverted.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Environment Settings</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Customize your local browser preferences for API response language, table density, and live telemetry polling.
        </p>
      </div>

      <div className="max-w-2xl space-y-6">
        <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
          <div className="p-4 border-b border-border/60 flex items-center justify-between bg-muted/20">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20">
                <Languages size={17} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">API & Error Language</h3>
                <p className="text-[11px] text-muted-foreground">Controls Accept-Language header and server error message localization</p>
              </div>
            </div>
          </div>
          <CardContent className="p-6">
            <div className="flex gap-3">
              <Button
                variant="outline"
                aria-pressed={lang === 'EN'}
                onClick={() => setLang('EN')}
                className={`flex-1 h-12 rounded-xl transition-all text-xs font-semibold ${
                  lang === 'EN'
                    ? 'border-primary bg-primary/10 text-primary shadow-2xs'
                    : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                English (EN)
              </Button>
              <Button
                variant="outline"
                aria-pressed={lang === 'VN'}
                onClick={() => setLang('VN')}
                className={`flex-1 h-12 rounded-xl transition-all text-xs font-semibold ${
                  lang === 'VN'
                    ? 'border-primary bg-primary/10 text-primary shadow-2xs'
                    : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                Tiếng Việt (VN)
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card shadow-xs overflow-hidden py-0 gap-0">
          <div className="p-4 border-b border-border/60 flex items-center justify-between bg-muted/20">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center border border-violet-500/20">
                <Globe size={17} />
              </div>
              <div>
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Interface Preferences</h3>
                <p className="text-[11px] text-muted-foreground">Live layout density and telemetry synchronization</p>
              </div>
            </div>
          </div>
          <CardContent className="p-6 space-y-5">
            {[
              {
                id: 'density' as const,
                label: 'Compact Table Density',
                desc: 'Reduce vertical padding in admin tables to fit more rows per viewport.',
              },
              {
                id: 'sync' as const,
                label: 'Real-time Live Sync',
                desc: 'Automatically poll server health telemetry on Overview (15s) and System Config (30s).',
              },
            ].map((item) => (
              <div key={item.id} className="flex items-center justify-between group gap-4">
                <div>
                  <span className="text-xs font-semibold text-foreground block group-hover:text-primary transition-colors">
                    {item.label}
                  </span>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={toggles[item.id]}
                  aria-label={`Toggle ${item.label}`}
                  onClick={() => handleToggle(item.id)}
                  className={`w-10 h-6 rounded-full relative p-0.5 transition-colors cursor-pointer shrink-0 ${
                    toggles[item.id] ? 'bg-primary' : 'bg-muted-foreground/30'
                  }`}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full shadow-xs transition-transform ${
                      toggles[item.id] ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!isDirty}
            className="px-5 text-muted-foreground hover:text-foreground"
            onClick={handleDiscard}
          >
            Discard
          </Button>
          <Button size="sm" disabled={!isDirty} className="px-5 font-medium shadow-xs" onClick={handleSave}>
            Save Environment
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
