import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RotateCcw, Settings } from 'lucide-react';
import type { SessionState, ToastItem } from './types';
import { getPack } from './i18n';
import { loadSession, saveSession, wipeSession } from './utils/storage';
import { stopSpeaking } from './utils/speech';
import { ToastContainer } from './components/ToastContainer';
import { SettingsModal } from './components/SettingsModal';
import { Step1Language } from './components/Step1Language';
import { Step2Problem } from './components/Step2Problem';
import { Step3Route } from './components/Step3Route';
import { Step4PaperForm } from './components/Step4PaperForm';
import { Step4OnlineForm } from './components/Step4OnlineForm';
import { Step5ReadBack } from './components/Step5ReadBack';
import { Step6SecurePortal } from './components/Step6SecurePortal';
import { Step7Submit } from './components/Step7Submit';

export function App() {
  const [session, setSession] = useState<SessionState>(() => loadSession());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  const notify = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pack = getPack(session.lang);

  const handleNewForm = () => {
    stopSpeaking();
    const fresh = wipeSession();
    // Preserve user's chosen voiceMode & AI provider settings when starting a new form
    setSession({ ...fresh, settings: session.settings });
    notify({
      title: pack.newForm,
      description: 'Session cleared (sessionStorage wiped).',
      variant: 'info',
    });
  };

  const handleBack = () => {
    stopSpeaking();
    setSession((s) => {
      if (s.step <= 1) return s;
      // If on Step 7 after paper route, go back to Step 5
      if (s.step === 7 && s.route === 'paper') {
        return { ...s, step: 5 };
      }
      return { ...s, step: (s.step - 1) as SessionState['step'] };
    });
  };

  return (
    <div className="min-h-screen bg-stone-200/70 sm:py-6">
      {/* Mobile-first container */}
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-stone-50 shadow-2xl sm:min-h-[820px] sm:rounded-[2rem] sm:border sm:border-stone-300 sm:overflow-hidden">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            {session.step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="rounded-xl p-2 text-stone-700 hover:bg-stone-100"
                aria-label={pack.back}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div>
              <h1 className="text-base font-black leading-tight text-stone-900">
                {pack.appTitle}
              </h1>
              <p className="text-[11px] font-bold text-brand-600">
                Step {session.step} / 7 • {pack.nativeName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewForm}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100"
              title="Wipe session and start fresh"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {pack.newForm}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-xl border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100"
              aria-label={pack.settings}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Main Screen Content */}
        <main className="flex-1 p-4 pb-10">
          {session.step === 1 && (
            <Step1Language
              selectedLang={session.lang}
              onSelect={(lang) => setSession((s) => ({ ...s, lang, step: 2 }))}
            />
          )}

          {session.step === 2 && (
            <Step2Problem
              lang={session.lang}
              settings={session.settings}
              onChangeLang={(lang) => setSession((s) => ({ ...s, lang }))}
              onConfirmScheme={(schemeId, problemText, extractedFields) =>
                setSession((s) => ({
                  ...s,
                  schemeId,
                  problemText,
                  fields: { ...s.fields, ...extractedFields },
                  step: 3,
                }))
              }
              notify={notify}
            />
          )}

          {session.step === 3 && (
            <Step3Route
              lang={session.lang}
              settings={session.settings}
              onSelectRoute={(route) => setSession((s) => ({ ...s, route, step: 4 }))}
            />
          )}

          {session.step === 4 && session.route === 'paper' && (
            <Step4PaperForm
              lang={session.lang}
              settings={session.settings}
              fields={session.fields}
              paperImageDataUrl={session.paperImageDataUrl}
              paperFields={session.paperFields}
              onUpdatePaper={(paperImageDataUrl, paperFields) =>
                setSession((s) => ({ ...s, paperImageDataUrl, paperFields }))
              }
              onUpdateFields={(fields) => setSession((s) => ({ ...s, fields }))}
              onComplete={() => setSession((s) => ({ ...s, step: 5 }))}
              notify={notify}
            />
          )}

          {session.step === 4 && session.route === 'online' && session.schemeId && (
            <Step4OnlineForm
              lang={session.lang}
              schemeId={session.schemeId}
              settings={session.settings}
              fields={session.fields}
              onUpdateFields={(fields) => setSession((s) => ({ ...s, fields }))}
              onComplete={() => setSession((s) => ({ ...s, step: 5 }))}
              notify={notify}
            />
          )}

          {session.step === 5 && session.schemeId && session.route && (
            <Step5ReadBack
              lang={session.lang}
              schemeId={session.schemeId}
              route={session.route}
              settings={session.settings}
              fields={session.fields}
              paperImageDataUrl={session.paperImageDataUrl}
              paperFields={session.paperFields}
              onUpdateFields={(fields) => setSession((s) => ({ ...s, fields }))}
              onConfirmAll={() => {
                if (session.route === 'online') {
                  setSession((s) => ({ ...s, step: 6 }));
                } else {
                  const confNo = `JV-PAPER-${Math.floor(100000 + Math.random() * 900000)}`;
                  setSession((s) => ({ ...s, confirmationNumber: confNo, step: 7 }));
                }
              }}
              notify={notify}
            />
          )}

          {session.step === 6 && session.schemeId && (
            <Step6SecurePortal
              lang={session.lang}
              schemeId={session.schemeId}
              fields={session.fields}
              onSubmitted={(confirmationNumber) =>
                setSession((s) => ({ ...s, confirmationNumber, step: 7 }))
              }
              notify={notify}
            />
          )}

          {session.step === 7 && session.schemeId && session.confirmationNumber && (
            <Step7Submit
              lang={session.lang}
              schemeId={session.schemeId}
              fields={session.fields}
              confirmationNumber={session.confirmationNumber}
              onNewForm={handleNewForm}
              notify={notify}
            />
          )}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        settings={session.settings}
        onChange={(settings) => setSession((s) => ({ ...s, settings }))}
        onClose={() => setSettingsOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
