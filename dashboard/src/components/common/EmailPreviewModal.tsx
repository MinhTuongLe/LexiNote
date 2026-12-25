import React, { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, Lock, RefreshCw, UserPlus, AlertTriangle, Trash2, Award, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ReModal from '@/components/ui/ReModal';
import { useGetMailPreviewQuery } from '@/store/api/usersApi';
import { getErrorMessage } from '@/utils/errors';

export type TemplateType =
  | 'verification'
  | 'forgot_password'
  | 'admin_reset'
  | 'welcome'
  | 'password_changed'
  | 'status_changed'
  | 'account_deleted'
  | 'role_updated'
  | 'sessions_revoked';

interface EmailPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: TemplateType;
  defaultRecipientName?: string;
  defaultRecipientEmail?: string;
  defaultCode?: string;
}

export const EmailPreviewModal: React.FC<EmailPreviewModalProps> = ({
  isOpen,
  onClose,
  defaultType = 'admin_reset',
  defaultRecipientName = 'Sample User',
  defaultRecipientEmail = 'user@example.com',
  defaultCode = '000000',
}) => {
  const [templateType, setTemplateType] = useState<TemplateType>(defaultType);
  const [fullName, setFullName] = useState(defaultRecipientName);
  const [recipientEmail, setRecipientEmail] = useState(defaultRecipientEmail);
  const [sampleCode, setSampleCode] = useState(defaultCode);
  const [debouncedFullName, setDebouncedFullName] = useState(defaultRecipientName);
  const [debouncedSampleCode, setDebouncedSampleCode] = useState(defaultCode);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      const nextName = defaultRecipientName || 'Sample User';
      const nextCode = defaultCode || '000000';
      setTemplateType(defaultType);
      setFullName(nextName);
      setRecipientEmail(defaultRecipientEmail || 'user@example.com');
      setSampleCode(nextCode);
      setDebouncedFullName(nextName);
      setDebouncedSampleCode(nextCode);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedFullName(fullName);
      setDebouncedSampleCode(sampleCode);
    }, 300);
    return () => clearTimeout(timer);
  }, [fullName, sampleCode]);

  const { data: previewData, isLoading, isError, error, refetch } = useGetMailPreviewQuery(
    {
      type: templateType,
      fullName: debouncedFullName.trim() || 'Sample User',
      code: debouncedSampleCode.trim() || '000000',
    },
    { skip: !isOpen }
  );

  const htmlContent = previewData?.html || '';
  const subject = previewData?.subject || '';

  const templateTabs: { id: TemplateType; label: string; icon: React.ElementType; activeClass: string }[] = [
    { id: 'verification', label: '1. Registration Verification', icon: Lock, activeClass: 'bg-purple-600 text-white shadow-purple-500/20' },
    { id: 'forgot_password', label: '2. Forgot Password', icon: KeyRound, activeClass: 'bg-rose-600 text-white shadow-rose-500/20' },
    { id: 'admin_reset', label: '3. Admin Password Reset', icon: ShieldCheck, activeClass: 'bg-sky-600 text-white shadow-sky-500/20' },
    { id: 'welcome', label: '4. Welcome Email', icon: UserPlus, activeClass: 'bg-emerald-600 text-white shadow-emerald-500/20' },
    { id: 'password_changed', label: '5. Password Changed Alert', icon: Lock, activeClass: 'bg-amber-600 text-white shadow-amber-500/20' },
    { id: 'status_changed', label: '6. Account Status Update', icon: AlertTriangle, activeClass: 'bg-red-600 text-white shadow-red-500/20' },
    { id: 'account_deleted', label: '7. Account Deletion', icon: Trash2, activeClass: 'bg-pink-700 text-white shadow-pink-500/20' },
    { id: 'role_updated', label: '8. Role Updated', icon: Award, activeClass: 'bg-indigo-600 text-white shadow-indigo-500/20' },
    { id: 'sessions_revoked', label: '9. Sessions Revoked', icon: Zap, activeClass: 'bg-orange-600 text-white shadow-orange-500/20' },
  ];

  return (
    <ReModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClassName="max-w-5xl"
      title="Email Preview Center"
      description="Inspect live responsive HTML email templates across all 9 system notification flows"
      footer={
        <div className="flex items-center justify-between w-full gap-4">
          <span className="text-xs text-muted-foreground">
            Rendered using production HTML email templates compatible with Gmail, Outlook, and Apple Mail.
          </span>
          <Button variant="outline" onClick={onClose} size="sm" className="rounded-xl shrink-0">
            Close Preview
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Template Controls */}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {templateTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = templateType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTemplateType(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? `${tab.activeClass} shadow-md`
                      : 'bg-muted/80 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <label htmlFor="mail-preview-name" className="text-xs font-medium text-muted-foreground mb-1 block">
                Sample Recipient Name
              </label>
              <Input
                id="mail-preview-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter recipient name..."
                className="h-8 text-xs rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="mail-preview-email" className="text-xs font-medium text-muted-foreground mb-1 block">
                Sample Recipient Email
              </label>
              <Input
                id="mail-preview-email"
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="user@example.com"
                className="h-8 text-xs rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="mail-preview-code" className="text-xs font-medium text-muted-foreground mb-1 block">
                Sample OTP / Temporary Password
              </label>
              <Input
                id="mail-preview-code"
                value={sampleCode}
                onChange={(e) => setSampleCode(e.target.value)}
                placeholder="6-digit code / password..."
                className="h-8 text-xs rounded-lg font-mono"
              />
            </div>
          </div>
        </div>

        {/* Email Client Inbox Frame Simulation */}
        <div className="bg-slate-900/5 dark:bg-slate-950 p-3 rounded-xl flex flex-col">
          <div className="bg-background border border-border rounded-t-xl p-3 border-b space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground truncate max-w-md">
                {isError ? 'Preview unavailable' : subject || 'Loading subject...'}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono shrink-0">Preview Mode</span>
            </div>
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
              <span><strong>From:</strong> LexiNote App &lt;no-reply@lexinote.app&gt;</span>
              <span><strong>To:</strong> {recipientEmail || 'user@example.com'}</span>
            </div>
          </div>

          <div className="h-[460px] bg-white border-x border-b border-border rounded-b-xl overflow-hidden relative">
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                <RefreshCw className="w-6 h-6 animate-spin text-primary" />
              </div>
            )}
            {isError ? (
              <div role="alert" className="h-full flex flex-col items-center justify-center gap-2 p-6 text-center text-xs bg-card">
                <AlertTriangle className="w-6 h-6 text-destructive" />
                <p className="font-semibold text-destructive">Failed to render email template</p>
                <p className="text-muted-foreground max-w-sm">
                  {getErrorMessage(error, 'Could not fetch rendered HTML from the server.')}
                </p>
                <Button size="xs" variant="outline" onClick={() => void refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <iframe
                title="Email Template Preview"
                srcDoc={htmlContent}
                className="w-full h-full border-0"
                sandbox=""
              />
            )}
          </div>
        </div>
      </div>
    </ReModal>
  );
};
