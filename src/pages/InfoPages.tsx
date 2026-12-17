import React, { useState } from 'react';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import { Language } from '../types';
import { getTranslations } from '../i18n/translations';

interface InfoPageProps {
  lang: Language;
}

export const AboutPage: React.FC<InfoPageProps> = ({ lang }) => {
  const t = getTranslations(lang).info.about;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <header className="pb-8 border-b border-slate-200">
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
          {t.title}
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
          {t.lead}
        </p>
      </header>

      <div className="space-y-8">
        {t.sections.map((section) => (
          <section key={section.heading} className="space-y-2.5">
            <h2 className="font-display font-bold text-xl text-slate-900">{section.heading}</h2>
            <p className="text-base text-slate-600 leading-relaxed">{section.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
};

export const PrivacyPolicyPage: React.FC<InfoPageProps> = ({ lang }) => {
  const t = getTranslations(lang).info.privacy;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <header className="pb-8 border-b border-slate-200">
        <p className="text-xs font-mono-nums text-slate-500">{t.updated}</p>
        <h1 className="mt-2 font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
          {t.title}
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
          {t.lead}
        </p>
      </header>

      <div className="space-y-8">
        {t.sections.map((section) => (
          <section key={section.heading} className="space-y-2.5">
            <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
              {section.heading}
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">{section.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
};

export const ContactPage: React.FC<InfoPageProps> = ({ lang }) => {
  const t = getTranslations(lang).info.contact;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<string>(t.topics[0]);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <header className="pb-6 border-b border-slate-200">
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
          {t.title}
        </h1>
        <p className="mt-2 text-base text-slate-600 max-w-2xl">{t.lead}</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          {submitted ? (
            <div className="py-8 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="font-display font-bold text-xl text-slate-900">{t.sentTitle}</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                {t.sentBody}
              </p>
              <button
                type="button"
                onClick={() => {
                  setName('');
                  setEmail('');
                  setMessage('');
                  setSubmitted(false);
                }}
                className="min-h-[42px] px-5 py-2 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                {t.sendAnother}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.nameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1.5">
                  {t.topicLabel}
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-blue-600"
                >
                  {t.topics.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1.5">
                  {t.messageLabel}
                </label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{t.sendBtn}</span>
              </button>
            </form>
          )}
        </section>

        <aside className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-6 space-y-5">
          <div className="flex items-center gap-2.5 text-slate-900">
            <Mail className="w-5 h-5 text-blue-700" />
            <h2 className="font-display font-bold text-base">{t.supportHoursTitle}</h2>
          </div>
          <ul className="space-y-3 text-sm text-slate-600 leading-relaxed">
            {t.supportNotes.map((note) => (
              <li key={note} className="pb-3 border-b border-slate-200/80 last:border-b-0 last:pb-0">
                {note}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
};
