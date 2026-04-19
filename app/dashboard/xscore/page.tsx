'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { calculateXScore, getTier, getTierColor, getTierBadgeColor, type XScoreBreakdown } from '@/lib/xscore'
import { TrendingUp, Award, Shield, BookOpen, Users, AlertTriangle, CheckCircle, Star, Zap, Target } from 'lucide-react'

export default function XScorePage() {
  const { user } = useAuth()
  const [breakdown, setBreakdown] = useState<XScoreBreakdown | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) fetchXScore()
  }, [user])

  const fetchXScore = async () => {
    if (!user) return
    try {
      const data = await calculateXScore(user.id)
      setBreakdown(data)
    } catch (error) {
      console.error('Error calculating XScore:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (!breakdown) {
    return (
      <div className="text-center py-20">
        <AlertTriangle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900">Unable to calculate XScore</h2>
      </div>
    )
  }

  const scorePercent = breakdown.totalScore / 100
  const circumference = 2 * Math.PI * 100
  const dashOffset = circumference * (1 - scorePercent)

  const factors = [
    { label: 'Sessions Completed', value: breakdown.sessionsCompleted, score: `+${breakdown.sessionsCompletedScore}`, icon: CheckCircle, color: 'text-green-600', bgColor: 'bg-green-50' },
    { label: 'Average Rating', value: `${breakdown.averageRating}/5`, score: `+${breakdown.averageRatingScore}`, icon: Star, color: 'text-yellow-600', bgColor: 'bg-yellow-50' },
    { label: 'Reliability Rate', value: `${breakdown.reliabilityRate}%`, score: `+${breakdown.reliabilityScore}`, icon: Shield, color: 'text-blue-600', bgColor: 'bg-blue-50' },
    { label: 'Skills Diversity', value: `${breakdown.skillsDiversity} skills`, score: `+${breakdown.skillsDiversityScore}`, icon: BookOpen, color: 'text-purple-600', bgColor: 'bg-purple-50' },
    { label: 'Community Engagement', value: breakdown.communityEngagement, score: `+${breakdown.communityEngagementScore}`, icon: Users, color: 'text-cyan-600', bgColor: 'bg-cyan-50' },
  ]

  const penalties = [
    { label: 'Cancellations', value: breakdown.cancellations, score: breakdown.cancellationPenalty > 0 ? `-${breakdown.cancellationPenalty}` : '0', icon: AlertTriangle, color: 'text-orange-600', bgColor: 'bg-orange-50' },
    { label: 'No-Shows', value: breakdown.noShows, score: breakdown.noShowPenalty > 0 ? `-${breakdown.noShowPenalty}` : '0', icon: AlertTriangle, color: 'text-red-600', bgColor: 'bg-red-50' },
  ]

  const tips = [
    { text: 'Complete more teaching sessions to earn points', icon: Zap, show: breakdown.sessionsCompleted < 3 },
    { text: 'Maintain high ratings by being prepared and helpful', icon: Star, show: breakdown.averageRating < 4 },
    { text: 'Never miss a confirmed session to keep reliability high', icon: Shield, show: breakdown.reliabilityRate < 90 },
    { text: 'Add more skills to your profile to boost diversity', icon: BookOpen, show: breakdown.skillsDiversity < 3 },
    { text: 'Connect with more users and stay active in chats', icon: Users, show: breakdown.communityEngagement < 5 },
    { text: 'You\'re doing great! Keep up the excellent work!', icon: Target, show: breakdown.totalScore >= 60 },
  ].filter(t => t.show)

  const tierLevels = [
    { name: 'Newcomer', min: 0, max: 19, color: 'bg-gray-400' },
    { name: 'Rising', min: 20, max: 39, color: 'bg-green-500' },
    { name: 'Skilled', min: 40, max: 59, color: 'bg-blue-500' },
    { name: 'Expert', min: 60, max: 79, color: 'bg-purple-500' },
    { name: 'Master', min: 80, max: 100, color: 'bg-amber-500' },
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900">Your XScore</h1>
        <p className="text-gray-600 mt-1">Track your reputation and trust level</p>
      </div>

      {/* Score Gauge */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
        <div className="flex flex-col md:flex-row items-center gap-8">
          {/* Circular Gauge */}
          <div className="relative w-56 h-56 flex-shrink-0">
            <svg className="transform -rotate-90 w-56 h-56">
              <circle cx="112" cy="112" r="100" stroke="currentColor" strokeWidth="16" fill="transparent" className="text-gray-100" />
              <circle
                cx="112" cy="112" r="100"
                stroke="url(#xscoreGradient)" strokeWidth="16" fill="transparent"
                strokeDasharray={circumference} strokeDashoffset={dashOffset}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out"
              />
              <defs>
                <linearGradient id="xscoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#14b8a6" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className="text-5xl font-bold bg-gradient-to-r from-primary-500 to-accent-500 bg-clip-text text-transparent">
                  {breakdown.totalScore}
                </div>
                <div className="text-gray-500 text-sm mt-1">out of 100</div>
              </div>
            </div>
          </div>

          {/* Tier Info */}
          <div className="flex-1 text-center md:text-left">
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border font-semibold text-lg mb-3 ${getTierBadgeColor(breakdown.tier)}`}>
              <Award className="w-5 h-5" />
              {breakdown.tier}
            </div>
            <p className="text-gray-600 mb-4">
              {breakdown.tier === 'Newcomer' && 'Welcome! Complete sessions and engage with the community to build your score.'}
              {breakdown.tier === 'Rising' && 'You\'re building momentum! Keep teaching and learning to level up.'}
              {breakdown.tier === 'Skilled' && 'Great progress! You\'re becoming a reliable community member.'}
              {breakdown.tier === 'Expert' && 'Impressive! Your reputation reflects consistent quality and engagement.'}
              {breakdown.tier === 'Master' && 'Outstanding! You\'re a top-tier member of the XSkill community.'}
            </p>

            {/* Tier Progress Bar */}
            <div className="space-y-2">
              <div className="flex gap-1">
                {tierLevels.map(t => (
                  <div key={t.name} className="flex-1">
                    <div className={`h-2 rounded-full ${breakdown.totalScore >= t.min ? t.color : 'bg-gray-200'} transition-colors`} />
                    <p className="text-[10px] text-gray-400 mt-1 text-center">{t.name}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Score Breakdown */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary-500" /> Score Breakdown
        </h2>

        <div className="space-y-3">
          {factors.map((factor, i) => {
            const Icon = factor.icon
            return (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${factor.bgColor}`}>
                    <Icon className={`w-4 h-4 ${factor.color}`} />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{factor.label}</p>
                    <p className="text-sm text-gray-500">{factor.value}</p>
                  </div>
                </div>
                <span className="font-semibold text-green-600">{factor.score}</span>
              </div>
            )
          })}

          {/* Divider */}
          <div className="border-t border-gray-200 my-2"></div>

          {penalties.map((penalty, i) => {
            const Icon = penalty.icon
            return (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${penalty.bgColor}`}>
                    <Icon className={`w-4 h-4 ${penalty.color}`} />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{penalty.label}</p>
                    <p className="text-sm text-gray-500">{penalty.value} occurrences</p>
                  </div>
                </div>
                <span className={`font-semibold ${parseInt(penalty.score) < 0 ? 'text-red-600' : 'text-gray-400'}`}>
                  {penalty.score}
                </span>
              </div>
            )
          })}

          {/* Total */}
          <div className="border-t-2 border-gray-200 mt-2 pt-3">
            <div className="flex items-center justify-between p-3 bg-gradient-to-r from-primary-50 to-accent-50 rounded-lg">
              <span className="font-bold text-gray-900 text-lg">Total XScore</span>
              <span className="font-bold text-2xl bg-gradient-to-r from-primary-600 to-accent-500 bg-clip-text text-transparent">
                {breakdown.totalScore}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tips to Improve */}
      {tips.length > 0 && (
        <div className="bg-gradient-to-r from-primary-50 to-accent-50 rounded-2xl p-6 border border-primary-100">
          <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary-500" /> Tips to Improve
          </h2>
          <div className="space-y-3">
            {tips.map((tip, i) => {
              const Icon = tip.icon
              return (
                <div key={i} className="flex items-start gap-3">
                  <Icon className="w-5 h-5 text-primary-500 mt-0.5 flex-shrink-0" />
                  <p className="text-gray-700">{tip.text}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
