import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/common/Spinner';
import progressService from '../../services/progressService';
import toast from 'react-hot-toast';
import moment from 'moment';
import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  BrainCircuit,
  Clock,
  FileText,
  Flame,
  Images,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

const SOURCE_META = {
  pdf: { label: 'PDF', icon: FileText },
  images: { label: 'PHOTOS', icon: Images },
  topic: { label: 'TOPIC', icon: Sparkles },
};

const getHeatLevel = (count) => {
  if (!count || count <= 0) return 'bg-(--bg-subtle) border-(--border-hairline)';
  if (count === 1) return 'bg-emerald-500/25 border-emerald-500/30';
  if (count <= 3) return 'bg-emerald-500/55 border-emerald-500/60';
  return 'bg-emerald-500 border-emerald-600/80';
};

const DashboardPage = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const data = await progressService.getDashboardData();
        setDashboard(data);
      } catch (error) {
        console.error(error);
        toast.error('Failed to fetch dashboard data.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) return <Spinner />;

  if (!dashboard || !dashboard.overview) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-(--bg-subtle) border border-(--border-hairline) mb-4">
            <TrendingUp className="w-7 h-7 text-(--text-muted)" />
          </div>
          <p className="text-(--text-secondary) text-sm">No dashboard data available.</p>
        </div>
      </div>
    );
  }

  const { overview, heatmap = [], recentActivity } = dashboard;
  const recentDocs = recentActivity?.documents || recentActivity?.document || [];
  const recentQuizzes = recentActivity?.quizzes || [];
  const continueDoc = recentDocs[0] || null;
  const continuePercent =
    continueDoc?.chapterCount > 0
      ? Math.min(100, Math.round((continueDoc.studyNoteCount / continueDoc.chapterCount) * 100))
      : continueDoc?.status === 'ready'
        ? 20
        : 0;

  // Group 70-day heatmap into 10 vertical week columns of 7 days each
  const weekColumns = [];
  for (let i = 0; i < heatmap.length; i += 7) {
    weekColumns.push(heatmap.slice(i, i + 7));
  }

  const kpis = [
    {
      label: 'Study Sets',
      value: overview.totalDocuments || 0,
      sub: `${overview.totalStudyNotes || 0} notes saved`,
      icon: FileText,
      to: '/documents',
    },
    {
      label: 'Avg Quiz Score',
      value: `${overview.averageScore || 0}%`,
      sub: `${overview.completedQuizzes || 0}/${overview.totalQuizzes || 0} completed`,
      icon: Award,
      to: '/quizzes',
    },
    {
      label: 'Cards Reviewed',
      value: overview.reviewedFlashcards || 0,
      sub: `${overview.starredFlashcards || 0} starred`,
      icon: BookOpen,
      to: '/flashcards',
    },
    {
      label: 'Study Streak',
      value: `${overview.studyStreak || 0}d`,
      sub: overview.studyStreak > 0 ? 'Streak active' : 'Start today',
      icon: Flame,
      to: '/documents',
    },
  ];

  const docActivities = recentDocs.map((doc) => ({
    id: `doc-${doc._id}`,
    title: doc.title,
    timestamp: doc.lastAccessed,
    link: doc.sourceType === 'topic' ? `/documents/${doc._id}?tab=study-notes` : `/documents/${doc._id}`,
    type: 'document',
    meta: (doc.sourceType || 'pdf').toUpperCase(),
  }));

  const quizActivities = recentQuizzes.map((quiz) => ({
    id: `quiz-${quiz._id}`,
    title: quiz.title,
    timestamp: quiz.completedAt || quiz.createdAt,
    link: quiz.completedAt ? `/quizzes/${quiz._id}/results` : `/quizzes/${quiz._id}`,
    type: 'quiz',
    meta: quiz.completedAt ? `${quiz.score ?? 0}%` : 'Pending',
  }));

  const combinedActivities = [...docActivities, ...quizActivities]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 6);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Greeting + Quick Start Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-[32px] font-semibold text-(--text-primary) tracking-tight leading-tight">
            Welcome back, {user?.username || 'Learner'}
          </h1>
          <p className="text-[14px] text-(--text-secondary) mt-1">
            Ready for today&apos;s focused study session?
          </p>
        </div>

        {/* Inline Quick-Start Actions */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-(--bg-surface) border border-(--border-hairline) self-start lg:self-auto">
          <Link
            to="/documents?create=pdf"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-(--text-secondary) hover:text-(--text-primary) hover:bg-(--bg-subtle) rounded-lg transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-(--accent)" />
            Drop PDF
          </Link>
          <span aria-hidden="true" className="w-px h-4 bg-(--border-hairline)" />
          <Link
            to="/documents?create=images"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-(--text-secondary) hover:text-(--text-primary) hover:bg-(--bg-subtle) rounded-lg transition-colors"
          >
            <Images className="w-3.5 h-3.5 text-(--accent)" />
            Snap Photos
          </Link>
          <span aria-hidden="true" className="w-px h-4 bg-(--border-hairline)" />
          <Link
            to="/documents?create=topic"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-(--text-secondary) hover:text-(--text-primary) hover:bg-(--bg-subtle) rounded-lg transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-(--accent)" />
            From Topic
          </Link>
        </div>
      </div>

      {/* Upper Bento: Continue Studying + Activity Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Continue Studying Hero */}
        <div className="lg:col-span-7 bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          {continueDoc ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-(--text-muted)">
                    Continue Studying
                  </span>
                  <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded-md bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary)">
                    {(SOURCE_META[continueDoc.sourceType] || SOURCE_META.pdf).label}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-(--text-primary) tracking-tight mb-1.5 break-words">
                  {continueDoc.title}
                </h2>
                <p className="text-[13px] text-(--text-secondary)">
                  {continueDoc.chapterCount > 0
                    ? `${continueDoc.studyNoteCount} of ${continueDoc.chapterCount} detailed ${continueDoc.sourceType === 'topic' ? 'modules' : 'chapters'} generated`
                    : 'Open to detect chapters and start generating visual study notes.'}
                </p>
              </div>

              <div className="mt-6 space-y-4">
                <div>
                  <div className="w-full h-1.5 rounded-full bg-(--bg-subtle) overflow-hidden">
                    <div
                      className="h-full rounded-full bg-(--accent) transition-all duration-300"
                      style={{ width: `${continuePercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="font-mono text-[11px] text-(--text-muted) tabular-nums">
                      {continuePercent}% ready
                    </span>
                    <span className="text-[11px] text-(--text-muted)">
                      {continueDoc.lastAccessed ? moment(continueDoc.lastAccessed).fromNow() : ''}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Link
                    to={`/documents/${continueDoc._id}?tab=study-notes`}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-[13px] font-semibold rounded-lg transition-colors"
                  >
                    Resume Studying
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <div className="py-6 flex flex-col items-start justify-center">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-(--text-muted) mb-2">
                Get Started
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-(--text-primary) mb-1.5">
                Create your first study set
              </h2>
              <p className="text-[13.5px] text-(--text-secondary) mb-5 max-w-md">
                Upload a PDF book, add photos of your handwritten notes, or start directly from any topic.
              </p>
              <Link
                to="/documents?create=pdf"
                className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) hover:bg-(--accent-hover) text-white text-[13px] font-semibold rounded-lg transition-colors"
              >
                New Study Set
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Real 10-Week Study Activity Heatmap */}
        <div className="lg:col-span-5 bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <span className="text-[14px] font-semibold text-(--text-primary)">Study Activity</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-(--accent-soft) border border-(--accent-border) font-mono text-[11px] font-medium text-(--accent-text) tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-(--accent)" />
              {overview.studyStreak || 0}-day streak
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="grid grid-flow-col auto-cols-fr gap-1.5 min-w-[220px]">
              {weekColumns.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                  {week.map((day) => (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.count} action${day.count === 1 ? '' : 's'}`}
                      className={`aspect-square rounded-[4px] border transition-colors ${getHeatLevel(day.count)}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-(--border-hairline) text-[11px] text-(--text-muted)">
            <span className="font-mono">Last 10 weeks</span>
            <div className="flex items-center gap-1">
              <span>Less</span>
              <span className="w-2.5 h-2.5 rounded-[2px] border bg-(--bg-subtle) border-(--border-hairline)" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/25" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/55" />
              <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500" />
              <span>More</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((stat) => (
          <Link
            key={stat.label}
            to={stat.to}
            className="group bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-4 sm:p-5 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[12px] font-medium text-(--text-secondary) group-hover:text-(--text-primary) transition-colors leading-tight">
                {stat.label}
              </span>
              <stat.icon className="w-4 h-4 text-(--text-muted) group-hover:text-(--accent) transition-colors shrink-0" />
            </div>
            <p className="font-mono text-2xl sm:text-[28px] font-semibold text-(--text-primary) tracking-tight tabular-nums">
              {stat.value}
            </p>
            <p className="text-[11.5px] text-(--text-muted) mt-1 truncate">{stat.sub}</p>
          </Link>
        ))}
      </div>

      {/* Study Library Preview */}
      {recentDocs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-(--text-primary)">Study Library</h3>
            <Link
              to="/documents"
              className="text-xs font-semibold text-(--accent-text) hover:underline inline-flex items-center gap-1"
            >
              View all ({overview.totalDocuments || recentDocs.length})
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {recentDocs.slice(0, 3).map((doc) => {
              const meta = SOURCE_META[doc.sourceType] || SOURCE_META.pdf;
              const pct =
                doc.chapterCount > 0
                  ? Math.min(100, Math.round((doc.studyNoteCount / doc.chapterCount) * 100))
                  : 0;
              return (
                <Link
                  key={doc._id}
                  to={doc.sourceType === 'topic' ? `/documents/${doc._id}?tab=study-notes` : `/documents/${doc._id}`}
                  className="group bg-(--bg-surface) border border-(--border-hairline) hover:border-(--border-strong) rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-block font-mono text-[10px] font-medium px-2 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary) mb-2">
                        {meta.label}
                      </span>
                      <p className="text-[14px] font-semibold text-(--text-primary) group-hover:text-(--accent-text) transition-colors line-clamp-1">
                        {doc.title}
                      </p>
                      <p className="text-[12px] text-(--text-muted) mt-0.5">
                        {doc.chapterCount > 0 ? `${doc.chapterCount} chapters • ` : ''}
                        {moment(doc.lastAccessed).fromNow()}
                      </p>
                    </div>
                    {doc.sourceType === 'images' && doc.thumbnailUrl ? (
                      <img
                        src={doc.thumbnailUrl}
                        alt={doc.title}
                        className="w-11 h-11 rounded-lg object-cover border border-(--border-hairline) shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-muted) shrink-0">
                        <meta.icon className="w-4.5 h-4.5" />
                      </div>
                    )}
                  </div>
                  <div className="w-full h-1 rounded-full bg-(--bg-subtle) overflow-hidden">
                    <div
                      className="h-full rounded-full bg-(--accent)"
                      style={{ width: `${pct || (doc.status === 'ready' ? 12 : 0)}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Activity */}
      <section className="bg-(--bg-surface) border border-(--border-hairline) rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <Clock className="w-4 h-4 text-(--text-muted)" />
          <h3 className="text-[15px] font-semibold text-(--text-primary)">Recent Activity</h3>
        </div>

        {combinedActivities.length > 0 ? (
          <div className="divide-y divide-(--border-hairline)">
            {combinedActivities.map((activity) => (
              <div
                key={activity.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-(--bg-subtle) border border-(--border-hairline) flex items-center justify-center text-(--text-muted) shrink-0">
                    {activity.type === 'quiz' ? (
                      <BrainCircuit className="w-4 h-4" />
                    ) : (
                      <BookMarked className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-(--text-primary) truncate">
                      {activity.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-(--text-muted)">
                      <span>{activity.timestamp ? moment(activity.timestamp).fromNow() : 'Recently'}</span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-(--bg-subtle) border border-(--border-hairline) text-(--text-secondary)">
                        {activity.meta}
                      </span>
                    </div>
                  </div>
                </div>
                <Link
                  to={activity.link}
                  className="self-start sm:self-center ml-11 sm:ml-0 text-xs font-semibold text-(--accent-text) hover:underline whitespace-nowrap"
                >
                  {activity.type === 'quiz' && activity.meta === 'Pending' ? 'Take Quiz →' : 'Open →'}
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-(--text-muted) py-6 text-center">
            No recent activity yet. Create a study set to get started.
          </p>
        )}
      </section>
    </div>
  );
};

export default DashboardPage;
