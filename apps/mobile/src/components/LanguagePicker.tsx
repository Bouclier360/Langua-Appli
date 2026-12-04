import { useState } from 'react';
import { Choice } from './ui';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { authClient } from '../lib/auth-client';

type Option = 'device' | 'fr' | 'en';

/** French / English / follow the phone. Saved on the device and, when signed in, on the account. */
export function LanguagePicker() {
  const { choice, setChoice, t } = useI18n();
  const session = authClient.useSession();
  const [saving, setSaving] = useState(false);

  const onChange = async (value: Option) => {
    const next = value === 'device' ? null : value;
    if (saving) return;
    setSaving(true);
    try {
      // Save on the account first so the next profile refresh does not switch back.
      if (session.data) await api.setUiLanguage(next).catch(() => undefined);
      setChoice(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Choice<Option>
      label={t('common.language')}
      options={[
        { value: 'device', label: t('common.languageDevice') },
        { value: 'fr', label: 'Français' },
        { value: 'en', label: 'English' },
      ]}
      value={choice ?? 'device'}
      onChange={(v) => void onChange(v)}
    />
  );
}
