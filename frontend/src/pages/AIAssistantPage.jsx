import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, CalendarCheck2, History, Loader2, Send, Sparkles } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';

const EXAMPLE_PROMPTS = [
  'My AC is not cooling properly and makes a humming noise.',
  'Water is leaking under my kitchen sink.',
  'Circuit breaker keeps tripping whenever I use the microwave.',
  'My home Wi-Fi drops constantly in the bedrooms.',
];

export default function AIAssistantPage() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Describe your issue or service need in plain English. I will classify the category, diagnose the problem, and recommend matching services from our verified catalog.',
    },
  ]);
  const [history, setHistory] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    apiClient
      .get('/ai/history')
      .then((res) => setHistory(res.data.history || []))
      .catch(() => {});
  }, []);

  const submitPrompt = async (promptText) => {
    const trimmed = promptText.trim();
    if (trimmed.length < 4) {
      toast.error('Please enter at least a few words describing what you need.');
      return;
    }

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSubmitting(true);

    try {
      const { data } = await apiClient.post('/ai/recommend', { description: trimmed });
      const rec = data.recommendation;

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          recommendation: rec,
          originalRequest: trimmed,
        },
      ]);

      apiClient
        .get('/ai/history')
        .then((res) => setHistory(res.data.history || []))
        .catch(() => {});
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitPrompt(input);
  };

  const handleBookRecommended = (svc, rec, originalRequest) => {
    navigate(`/book?serviceId=${svc.serviceId}`, {
      state: {
        customerDescription: originalRequest,
        aiRecommendation: {
          category: rec.category,
          problem: rec.problem,
          reason: svc.reason,
          source: rec.source,
        },
      },
    });
  };

  return (
    <DashboardLayout
      title="AI Service Assistant"
      subtitle="Natural-language diagnostics & catalog-verified recommendations. You always confirm bookings manually."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Chat Interface */}
        <div className="card flex h-[640px] flex-col overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Smart Request Classifier</p>
                <p className="text-xs text-slate-500">Recommends only live MongoDB services</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
              <Sparkles className="h-3.5 w-3.5" />
              AI + Fallback Protected
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-brand-600 px-4 py-3 text-sm text-white shadow-sm">
                    {msg.text}
                  </div>
                ) : msg.recommendation ? (
                  <div className="w-full max-w-[92%] rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 p-4 shadow-sm">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-lg bg-brand-100 px-2.5 py-1 text-xs font-bold text-brand-800">
                        Category: {msg.recommendation.category}
                      </span>
                      <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Engine: {msg.recommendation.source === 'llm' ? 'LLM API' : 'Smart Fallback'}
                      </span>
                    </div>
                    <p className="mb-3 text-sm font-medium text-slate-700">
                      <span className="font-semibold text-slate-900">Problem Identified:</span>{' '}
                      {msg.recommendation.problem}
                    </p>

                    {msg.recommendation.recommendedServices?.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No matching active services were found in the catalog.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {msg.recommendation.recommendedServices.map((svc) => (
                          <div
                            key={svc.serviceId || svc.serviceName}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-bold text-slate-900">{svc.serviceName}</p>
                                {svc.price !== undefined && (
                                  <span className="text-xs font-semibold text-emerald-700">
                                    ${svc.price} · {svc.duration}m
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-slate-600">{svc.reason}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleBookRecommended(
                                  svc,
                                  msg.recommendation,
                                  msg.originalRequest
                                )
                              }
                              className="btn-primary shrink-0 px-3 py-2 text-xs"
                            >
                              <CalendarCheck2 className="h-3.5 w-3.5" />
                              Book Service
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                    {msg.text}
                  </div>
                )}
              </div>
            ))}

            {submitting && (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                Analyzing your request and matching catalog services...
              </div>
            )}
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="border-t border-slate-100 bg-white p-4"
          >
            <div className="flex gap-2.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g., My AC is not cooling properly..."
                className="input-field flex-1"
                disabled={submitting}
              />
              <button
                type="submit"
                disabled={submitting || !input.trim()}
                className="btn-primary shrink-0"
              >
                <Send className="h-4 w-4" />
                Analyze
              </button>
            </div>
          </form>
        </div>

        {/* Example Prompts & Recent History */}
        <div className="space-y-6">
          <div className="card p-5">
            <h3 className="text-sm font-bold text-slate-900">Try Sample Requests</h3>
            <p className="mt-1 text-xs text-slate-500">
              Click any example to test instant classification.
            </p>
            <div className="mt-3 space-y-2">
              {EXAMPLE_PROMPTS.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={submitting}
                  onClick={() => submitPrompt(example)}
                  className="w-full rounded-xl border border-slate-200 p-3 text-left text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50/40"
                >
                  &ldquo;{example}&rdquo;
                </button>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-brand-600" />
              <h3 className="text-sm font-bold text-slate-900">Recent Diagnostics</h3>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">No previous AI requests yet.</p>
            ) : (
              <div className="space-y-2.5">
                {history.slice(0, 5).map((item) => (
                  <div
                    key={item._id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {item.originalRequest}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-brand-700">
                      {item.predictedCategory}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
