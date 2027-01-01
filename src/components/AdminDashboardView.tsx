import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Users,
} from 'lucide-react';
import {
  downloadEncryptedAdminBackup,
  fetchAdminOverview,
  resetTestSubscriptions,
  type AdminOverviewData,
} from '../services/cloudApi';

type AdminTab = 'feedback' | 'contacts' | 'analytics';
type FeedbackFilter = 'all' | 'positive' | 'negative';

const FUNNEL_LABELS: Record<string, string> = {
  page_view: 'زيارات الموقع',
  mini_check_interact: 'بدء التجربة المجانية',
  mini_check_ai_analyze: 'تحليل التبرير في التجربة المجانية',
  mini_check_complete: 'الانتقال من التجربة المجانية للاشتراك',
  click_join_cta: 'الضغط على زر الانضمام / الباقات',
  view_auth: 'فتح صفحة التسجيل',
  sign_up: 'إنشاء حساب جديد',
  login: 'تسجيل دخول',
  view_checkout: 'الوصول لصفحة الدفع',
  select_plan: 'تغيير اختيار الباقة',
  purchase: 'إتمام الدفع والاشتراك',
  contact_submit: 'إرسال رسالة تواصل',
  faq_toggle: 'فتح سؤال شائع',
};

function formatArabicDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(d);
  } catch {
    return d.toLocaleString('ar-SA');
  }
}

export const AdminDashboardView: React.FC = () => {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('feedback');
  const [fbFilter, setFbFilter] = useState<FeedbackFilter>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const overview = await fetchAdminOverview();
      setData(overview);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة الإدارة.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const filteredFeedback = useMemo(() => {
    if (!data) return [];
    if (fbFilter === 'all') return data.feedback;
    return data.feedback.filter((item) => item.rating === fbFilter);
  }, [data, fbFilter]);

  const pageViewsCount = useMemo(() => {
    if (!data) return 0;
    const row = data.funnel.find((e) => e.event_name === 'page_view');
    return row ? row.unique_sessions || row.total : 0;
  }, [data]);

  const miniAiCount = useMemo(() => {
    if (!data) return 0;
    const row = data.funnel.find((e) => e.event_name === 'mini_check_ai_analyze');
    return row ? row.total : 0;
  }, [data]);

  const handleResetTests = async () => {
    setResetting(true);
    setResetNotice(null);
    try {
      const { resetCount } = await resetTestSubscriptions();
      setConfirmReset(false);
      setResetNotice(
        resetCount > 0
          ? `تم تصفير ${resetCount} اشتراك تجريبي بنجاح (مع الإبقاء على حساب المالك وأي دفعات حقيقية).`
          : 'لا توجد اشتراكات تجريبية فعّالة حالياً.'
      );
      await loadData(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تصفير اشتراكات التجربة.');
    } finally {
      setResetting(false);
    }
  };

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    setBackupNotice(null);
    setError(null);
    try {
      const { filename } = await downloadEncryptedAdminBackup();
      setBackupNotice(
        `تم تحميل النسخة الاحتياطية المشفّرة (${filename}) بتشفير AES-256-GCM بنجاح. احتفظي بها في مكان آمن.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل النسخة الاحتياطية المشفّرة.');
    } finally {
      setDownloadingBackup(false);
    }
  };

  if (loading && !data) {
    return (
      <section className="admin-page" aria-label="لوحة الإدارة">
        <div className="admin-loading-box">
          <Loader2 size={22} className="spin" aria-hidden="true" />
          <span>جارٍ تحميل لوحة الإدارة...</span>
        </div>
      </section>
    );
  }

  return (
    <section className="admin-page" aria-labelledby="admin-heading">
      <div className="admin-header">
        <div>
          <span className="admin-private-pill">
            <Lock size={13} aria-hidden="true" />
            خاصة بالإدارة فقط
          </span>
          <h1 id="admin-heading" className="page-title">
            لوحة الإدارة
          </h1>
          <p className="page-sub">
            متابعة تقييمات الأداة ورسائل التواصل والإحصائيات — لا تظهر هنا أي تفاصيل لمشاريع المستخدمين حفاظاً على خصوصيتهم.
          </p>
        </div>

        <div className="admin-header-actions">
          <button
            type="button"
            className="btn-outline admin-backup-btn"
            onClick={() => void handleDownloadBackup()}
            disabled={downloadingBackup}
          >
            {downloadingBackup ? (
              <Loader2 size={15} className="spin" aria-hidden="true" />
            ) : (
              <Download size={15} aria-hidden="true" />
            )}
            <span>نسخة احتياطية مشفّرة</span>
          </button>

          <button
            type="button"
            className="btn-outline admin-refresh-btn"
            onClick={() => void loadData(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} aria-hidden="true" />
            <span>تحديث البيانات</span>
          </button>
        </div>
      </div>

      {backupNotice && (
        <div className="auth-success-banner admin-backup-notice" role="status" aria-live="polite">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{backupNotice}</span>
        </div>
      )}

      {error && (
        <div className="login-error" role="alert">
          <ShieldAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          {/* KPI Summary Strip */}
          <div className="admin-kpi-grid" aria-label="ملخص الأرقام">
            <article className="admin-kpi-card">
              <div className="admin-kpi-top">
                <span>تقييمات الأداة</span>
                <ThumbsUp size={16} aria-hidden="true" />
              </div>
              <strong>{data.stats.totalFeedback}</strong>
              <small>
                {data.stats.positiveFeedback} إيجابي · {data.stats.negativeFeedback} سلبي
              </small>
            </article>

            <article className="admin-kpi-card">
              <div className="admin-kpi-top">
                <span>رسائل التواصل</span>
                <Mail size={16} aria-hidden="true" />
              </div>
              <strong>{data.stats.totalContacts}</strong>
              <small>رسالة واردة من الموقع</small>
            </article>

            <article className="admin-kpi-card">
              <div className="admin-kpi-top">
                <span>المشتركون الفعّالون</span>
                <Users size={16} aria-hidden="true" />
              </div>
              <strong>{data.stats.subscribedUsers}</strong>
              <small>
                من أصل {data.stats.totalUsers} حساب ({data.stats.monthlyUsers} شهري ·{' '}
                {data.stats.annualUsers} سنوي)
              </small>
            </article>

            <article className="admin-kpi-card">
              <div className="admin-kpi-top">
                <span>زوار 30 يوماً</span>
                <BarChart3 size={16} aria-hidden="true" />
              </div>
              <strong>{pageViewsCount}</strong>
              <small>{miniAiCount} تحليل في التجربة المجانية</small>
            </article>
          </div>

          {/* Section Tabs */}
          <div className="admin-tabs" role="tablist" aria-label="أقسام لوحة الإدارة">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'feedback'}
              className={`admin-tab-btn ${activeTab === 'feedback' ? 'active' : ''}`}
              onClick={() => setActiveTab('feedback')}
            >
              <MessageSquare size={15} aria-hidden="true" />
              <span>تقييمات الأداة</span>
              <span className="admin-tab-count">{data.stats.totalFeedback}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'contacts'}
              className={`admin-tab-btn ${activeTab === 'contacts' ? 'active' : ''}`}
              onClick={() => setActiveTab('contacts')}
            >
              <Mail size={15} aria-hidden="true" />
              <span>رسائل التواصل</span>
              <span className="admin-tab-count">{data.stats.totalContacts}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'analytics'}
              className={`admin-tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              <CreditCard size={15} aria-hidden="true" />
              <span>الإحصائيات والمدفوعات</span>
            </button>
          </div>

          {/* TAB 1: TOOL FEEDBACK */}
          {activeTab === 'feedback' && (
            <div className="admin-panel" role="tabpanel">
              <div className="admin-filter-row" role="group" aria-label="تصفية التقييمات">
                <button
                  type="button"
                  className={`admin-filter-pill ${fbFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setFbFilter('all')}
                >
                  الكل ({data.stats.totalFeedback})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill positive ${fbFilter === 'positive' ? 'active' : ''}`}
                  onClick={() => setFbFilter('positive')}
                >
                  <ThumbsUp size={13} aria-hidden="true" />
                  <span>إيجابي ({data.stats.positiveFeedback})</span>
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill negative ${fbFilter === 'negative' ? 'active' : ''}`}
                  onClick={() => setFbFilter('negative')}
                >
                  <ThumbsDown size={13} aria-hidden="true" />
                  <span>سلبي ({data.stats.negativeFeedback})</span>
                </button>
              </div>

              {filteredFeedback.length === 0 ? (
                <div className="admin-empty-box">
                  لا توجد تقييمات مطابقة لهذا التصنيف حتى الآن.
                </div>
              ) : (
                <div className="admin-cards-list">
                  {filteredFeedback.map((item) => (
                    <article
                      key={item.id}
                      className={`admin-entry-card ${item.rating}`}
                    >
                      <div className="admin-entry-head">
                        <span className={`admin-rating-badge ${item.rating}`}>
                          {item.rating === 'positive' ? (
                            <>
                              <ThumbsUp size={13} aria-hidden="true" />
                              <span>تقييم إيجابي</span>
                            </>
                          ) : (
                            <>
                              <ThumbsDown size={13} aria-hidden="true" />
                              <span>تقييم سلبي</span>
                            </>
                          )}
                        </span>
                        <time className="admin-entry-date">
                          {formatArabicDate(item.createdAt)}
                        </time>
                      </div>

                      <p className="admin-entry-body">
                        {item.comment ? item.comment : <em>(بدون تعليق مكتوب)</em>}
                      </p>

                      <div className="admin-entry-meta">
                        <span dir="ltr">{item.userEmail}</span>
                        {item.projectName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>مشروع : {item.projectName}</span>
                          </>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CONTACT MESSAGES */}
          {activeTab === 'contacts' && (
            <div className="admin-panel" role="tabpanel">
              {data.contacts.length === 0 ? (
                <div className="admin-empty-box">
                  لا توجد رسائل تواصل واردة حتى الآن.
                </div>
              ) : (
                <div className="admin-cards-list">
                  {data.contacts.map((msg) => (
                    <article key={msg.id} className="admin-entry-card">
                      <div className="admin-entry-head">
                        <strong className="admin-sender-name">{msg.name}</strong>
                        <time className="admin-entry-date">
                          {formatArabicDate(msg.createdAt)}
                        </time>
                      </div>

                      <p className="admin-entry-body">{msg.message}</p>

                      <div className="admin-entry-meta">
                        <a
                          href={`mailto:${encodeURIComponent(msg.email)}?subject=${encodeURIComponent('رد من منصة ميزان')}`}
                          className="admin-reply-link"
                          dir="ltr"
                        >
                          <Mail size={13} aria-hidden="true" />
                          <span>{msg.email}</span>
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ANALYTICS & PAYMENTS */}
          {activeTab === 'analytics' && (
            <div className="admin-panel admin-analytics-stack" role="tabpanel">
              {/* Test Subscriptions Cleanup Tool */}
              <div className="admin-tool-box">
                <div className="admin-tool-copy">
                  <strong>تصفير اشتراكات التجربة القديمة</strong>
                  <p>
                    يعيد أي حساب جرّب ببطاقة اختبار «ميسّر» إلى غير مشترك (مع الإبقاء على حسابكِ كمالكة وأي دفعات حقيقية).
                  </p>
                </div>

                {confirmReset ? (
                  <div className="admin-tool-confirm">
                    <button
                      type="button"
                      className="btn-danger"
                      disabled={resetting}
                      onClick={() => void handleResetTests()}
                    >
                      {resetting ? 'جارٍ التصفير...' : 'نعم، صفّر اشتراكات التجربة'}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={resetting}
                      onClick={() => setConfirmReset(false)}
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-outline admin-reset-test-btn"
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    <span>تصفير اشتراكات التجربة</span>
                  </button>
                )}
              </div>

              {resetNotice && (
                <div className="admin-success-banner" role="status">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>{resetNotice}</span>
                </div>
              )}

              {/* Funnel Events */}
              <div className="admin-subcard">
                <h2 className="admin-subcard-title">رحلة الزوار (آخر 30 يوماً)</h2>
                {data.funnel.length === 0 ? (
                  <p className="admin-muted-note">لا توجد أحداث مسجّلة خلال آخر 30 يوماً.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>الحدث</th>
                          <th>إجمالي المرات</th>
                          <th>جلسات فريدة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.funnel.map((row) => (
                          <tr key={row.event_name}>
                            <td>{FUNNEL_LABELS[row.event_name] || row.event_name}</td>
                            <td dir="ltr">{row.total}</td>
                            <td dir="ltr">{row.unique_sessions}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Traffic Sources */}
              {data.sources.length > 0 && (
                <div className="admin-subcard">
                  <h2 className="admin-subcard-title">مصادر الزيارات والحملات</h2>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>المصدر</th>
                          <th>الحملة</th>
                          <th>الجلسات</th>
                          <th>التسجيلات</th>
                          <th>الاشتراكات</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.sources.map((s, idx) => (
                          <tr key={`${s.source}_${s.campaign}_${idx}`}>
                            <td dir="ltr">{s.source}</td>
                            <td dir="ltr">{s.campaign}</td>
                            <td dir="ltr">{s.sessions}</td>
                            <td dir="ltr">{s.signups}</td>
                            <td dir="ltr">{s.purchases}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Recent Payments */}
              <div className="admin-subcard">
                <div className="admin-subcard-head">
                  <h2 className="admin-subcard-title">سجل المدفوعات (ميسّر)</h2>
                  <span className="admin-revenue-pill">
                    الإيراد الحقيقي : <strong>{data.stats.liveRevenueSar} ريال</strong>
                  </span>
                </div>
                {data.payments.length === 0 ? (
                  <p className="admin-muted-note">لا توجد عمليات دفع مسجّلة بعد.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>البريد</th>
                          <th>الباقة</th>
                          <th>المبلغ</th>
                          <th>الوضع</th>
                          <th>التاريخ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.payments.map((p) => (
                          <tr key={p.paymentId}>
                            <td dir="ltr">{p.userEmail}</td>
                            <td>{p.plan === 'annual' ? 'سنوية' : 'شهرية'}</td>
                            <td dir="ltr">{p.amountSar} SAR</td>
                            <td>
                              <span className={`admin-mode-pill ${p.mode}`}>
                                {p.mode === 'live' ? 'حقيقي' : 'تجريبي'}
                              </span>
                            </td>
                            <td>{formatArabicDate(p.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
