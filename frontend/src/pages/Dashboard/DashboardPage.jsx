import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Spinner from '../../components/common/Spinner';
import progressService from '../../services/progressService';
import toast from 'react-hot-toast';
import moment from 'moment';
import {
  FileText,
  BookOpen,
  BrainCircuit,
  TrendingUp,
  Clock,
  Flame,
  Award,
  Star,
  CheckCircle2,
} from 'lucide-react';

const DashboardPage = () => {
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

  if (loading) {
    return <Spinner />;
  }

  if (!dashboard || !dashboard.overview) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-slate-100 mb-4">
            <TrendingUp className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-slate-600 text-sm">No dashboard data available.</p>
        </div>
      </div>
    );
  }

  const { overview, recentActivity } = dashboard;

  const stats = [
    {
      label: 'Total Documents',
      value: overview.totalDocuments || 0,
      icon: FileText,
      gradient: 'from-blue-400 to-cyan-500',
      shadowColor: 'shadow-blue-500/25',
      to: '/documents',
    },
    {
      label: 'Total Flashcards',
      value: overview.totalFlashcards || 0,
      icon: BookOpen,
      gradient: 'from-purple-400 to-pink-500',
      shadowColor: 'shadow-purple-500/25',
      to: '/flashcards',
    },
    {
      label: 'Total Quizzes',
      value: overview.totalQuizzes || 0,
      icon: BrainCircuit,
      gradient: 'from-emerald-400 to-teal-500',
      shadowColor: 'shadow-emerald-500/25',
      to: '/quizzes',
    },
  ];

  const secondaryStats = [
    {
      label: 'Average Score',
      value: `${overview.averageScore || 0}%`,
      icon: Award,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Study Streak',
      value: `${overview.studyStreak || 0} day${overview.studyStreak === 1 ? '' : 's'}`,
      icon: Flame,
      color: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Reviewed Cards',
      value: overview.reviewedFlashcards || 0,
      icon: CheckCircle2,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Starred Cards',
      value: overview.starredFlashcards || 0,
      icon: Star,
      color: 'text-purple-600 bg-purple-50',
    },
  ];

  const docActivities = (recentActivity?.documents || recentActivity?.document || []).map((doc) => ({
    id: `doc-${doc._id}`,
    description: doc.title,
    timestamp: doc.lastAccessed,
    link: `/documents/${doc._id}`,
    type: 'document',
    meta: doc.status,
  }));

  const quizActivities = (recentActivity?.quizzes || []).map((quiz) => ({
    id: `quiz-${quiz._id}`,
    description: quiz.title,
    timestamp: quiz.completedAt || quiz.createdAt,
    link: quiz.completedAt ? `/quizzes/${quiz._id}/results` : `/quizzes/${quiz._id}`,
    type: 'quiz',
    meta: quiz.completedAt ? `Score: ${quiz.score ?? 0}%` : 'Pending',
  }));

  const combinedActivities = [...docActivities, ...quizActivities].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
  );

  return (
    <div className="relative min-h-full">
      <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] bg-[length:16px_16px] opacity-30 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mb-1">Dashboard</h1>
          <p className="text-slate-500 text-sm">Track your learning progress and activity</p>
        </div>

        {/* Primary Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-5">
          {stats.map((stat) => (
            <Link
              key={stat.label}
              to={stat.to}
              className="group relative block bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/50 p-6 hover:shadow-2xl hover:shadow-slate-300/50 hover:border-emerald-200 transition-all duration-300 hover:-translate-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide group-hover:text-emerald-600 transition-colors min-w-0">
                  {stat.label}
                </span>
                <div
                  className={`w-11 h-11 shrink-0 rounded-xl bg-linear-to-br ${stat.gradient} shadow-lg ${stat.shadowColor} flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}
                >
                  <stat.icon className="w-5 h-5 text-white" strokeWidth={2} />
                </div>
              </div>
              <div className="text-3xl font-semibold text-slate-900 tracking-tight">
                {stat.value}
              </div>
            </Link>
          ))}
        </div>

        {/* Secondary Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {secondaryStats.map((stat) => (
            <div
              key={stat.label}
              className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl p-4 shadow-sm flex items-center gap-3"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.color}`}>
                <stat.icon className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 truncate">{stat.label}</p>
                <p className="text-lg font-semibold text-slate-900">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Recent Activity Section */}
        <div className="bg-white/80 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-xl shadow-slate-200/50 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-slate-100 to-slate-200 flex items-center justify-center">
              <Clock className="w-5 h-5 text-slate-600" />
            </div>
            <h3 className="text-xl font-semibold text-slate-900 tracking-tight">Recent Activity</h3>
          </div>

          {combinedActivities.length > 0 ? (
            <div className="space-y-3">
              {combinedActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="group flex items-center justify-between p-4 rounded-xl bg-slate-50/50 border border-slate-200/60 hover:bg-white hover:border-slate-300/60 hover:shadow-md transition-all duration-200"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          activity.type === 'document'
                            ? 'bg-linear-to-r from-blue-400 to-cyan-400'
                            : 'bg-linear-to-r from-emerald-400 to-teal-500'
                        }`}
                      />
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {activity.type === 'document' ? 'Accessed Document: ' : 'Quiz: '}
                        <span className="text-slate-700 font-semibold">{activity.description}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 pl-4 text-xs text-slate-500">
                      <span>{activity.timestamp ? moment(activity.timestamp).fromNow() : 'Recently'}</span>
                      {activity.meta && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize font-medium">
                          {activity.meta}
                        </span>
                      )}
                    </div>
                  </div>

                  <Link
                    to={activity.link}
                    className="ml-4 px-4 py-2 text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-all duration-200 whitespace-nowrap"
                  >
                    {activity.type === 'quiz' && activity.meta === 'Pending' ? 'Take Quiz' : 'View'}
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-slate-100 mb-4">
                <Clock className="w-8 h-8 text-slate-400" />
              </div>
              <p className="text-sm text-slate-600">No recent activity yet.</p>
              <p className="text-xs text-slate-500 mt-1">
                Start by uploading a document to generate flashcards and quizzes.
              </p>
              <Link
                to="/documents"
                className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-linear-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-500/25 transition-all duration-200"
              >
                Go to Documents
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
