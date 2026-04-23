import { supabase } from './supabase'

export interface XScoreBreakdown {
  sessionsCompleted: number
  sessionsCompletedScore: number
  averageRating: number
  averageRatingScore: number
  reliabilityRate: number
  reliabilityScore: number
  skillsDiversity: number
  skillsDiversityScore: number
  communityEngagement: number
  communityEngagementScore: number
  cancellations: number
  cancellationPenalty: number
  noShows: number
  noShowPenalty: number
  totalScore: number
  tier: XScoreTier
}

export type XScoreTier = 'Newcomer' | 'Rising' | 'Skilled' | 'Expert' | 'Master'

export function getTier(score: number): XScoreTier {
  if (score >= 80) return 'Master'
  if (score >= 60) return 'Expert'
  if (score >= 40) return 'Skilled'
  if (score >= 20) return 'Rising'
  return 'Newcomer'
}

export function getTierColor(tier: XScoreTier): string {
  switch (tier) {
    case 'Master': return 'from-yellow-400 to-amber-500'
    case 'Expert': return 'from-purple-500 to-indigo-600'
    case 'Skilled': return 'from-blue-500 to-cyan-500'
    case 'Rising': return 'from-green-500 to-emerald-500'
    case 'Newcomer': return 'from-gray-400 to-gray-500'
  }
}

export function getTierBadgeColor(tier: XScoreTier): string {
  switch (tier) {
    case 'Master': return 'bg-amber-100 text-amber-800 border-amber-300'
    case 'Expert': return 'bg-purple-100 text-purple-800 border-purple-300'
    case 'Skilled': return 'bg-blue-100 text-blue-800 border-blue-300'
    case 'Rising': return 'bg-green-100 text-green-800 border-green-300'
    case 'Newcomer': return 'bg-gray-100 text-gray-800 border-gray-300'
  }
}

export async function calculateXScore(userId: string): Promise<XScoreBreakdown> {
  // Fetch all sessions involving this user
  const { data: sessions } = await supabase
    .from('sessions')
    .select('*')
    .or(`teacher_id.eq.${userId},learner_id.eq.${userId}`)

  const allSessions = sessions || []

  // Sessions completed
  const sessionsCompleted = allSessions.filter(s => s.status === 'completed').length
  const sessionsCompletedScore = Math.min(sessionsCompleted * 10, 30) // Cap at 30

  // Average rating received
  const ratingsReceived: number[] = []
  allSessions.forEach(s => {
    if (s.status === 'completed') {
      if (s.teacher_id === userId && s.learner_rating) {
        ratingsReceived.push(s.learner_rating)
      }
      if (s.learner_id === userId && s.teacher_rating) {
        ratingsReceived.push(s.teacher_rating)
      }
    }
  })
  const averageRating = ratingsReceived.length > 0
    ? ratingsReceived.reduce((a, b) => a + b, 0) / ratingsReceived.length
    : 0
  const averageRatingScore = Math.round(averageRating * 8) // Max 40 (5 * 8)

  // Reliability rate (ignore pending and declined)
  const relevantForReliability = allSessions.filter(
    s => s.status === 'confirmed' || s.status === 'completed' || s.status === 'cancelled' || s.status === 'no_show'
  )
  const confirmedOrCompleted = relevantForReliability.filter(
    s => s.status === 'confirmed' || s.status === 'completed'
  ).length
  const total = relevantForReliability.length
  const reliabilityRate = total > 0 ? confirmedOrCompleted / total : 1
  const reliabilityScore = Math.round(reliabilityRate * 20) // Max 20

  // Skills diversity
  const { data: userData } = await supabase
    .from('users')
    .select('skills_offered, skills_learning')
    .eq('id', userId)
    .single()

  const skillsOffered = userData?.skills_offered?.length || 0
  const skillsLearning = userData?.skills_learning?.length || 0
  const skillsDiversity = skillsOffered + skillsLearning
  const skillsDiversityScore = Math.min(skillsDiversity * 5, 15) // Cap at 15

  // Community engagement (matches + messages sent)
  const { count: matchCount } = await supabase
    .from('matches')
    .select('*', { count: 'exact', head: true })
    .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)

  const { count: messageCount } = await supabase
    .from('messages')
    .select('*', { count: 'exact', head: true })
    .eq('sender_id', userId)

  const communityEngagement = (matchCount || 0) + Math.min((messageCount || 0), 50)
  const communityEngagementScore = Math.min(communityEngagement * 2, 10) // Cap at 10

  // Penalties
  const cancellations = allSessions.filter(s => s.status === 'cancelled').length
  const cancellationPenalty = cancellations * 15

  const noShows = allSessions.filter(s => s.status === 'no_show').length
  const noShowPenalty = noShows * 25

  // Total score (0 to 100)
  const rawScore = sessionsCompletedScore
    + averageRatingScore
    + reliabilityScore
    + skillsDiversityScore
    + communityEngagementScore
    - cancellationPenalty
    - noShowPenalty

  const totalScore = Math.max(0, Math.min(100, rawScore))

  return {
    sessionsCompleted,
    sessionsCompletedScore,
    averageRating: Math.round(averageRating * 10) / 10,
    averageRatingScore,
    reliabilityRate: Math.round(reliabilityRate * 100),
    reliabilityScore,
    skillsDiversity,
    skillsDiversityScore,
    communityEngagement,
    communityEngagementScore,
    cancellations,
    cancellationPenalty,
    noShows,
    noShowPenalty,
    totalScore,
    tier: getTier(totalScore),
  }
}

// Update the user's x_score in the database
export async function updateUserXScore(userId: string): Promise<number> {
  const breakdown = await calculateXScore(userId)

  await supabase
    .from('users')
    .update({ x_score: breakdown.totalScore })
    .eq('id', userId)

  return breakdown.totalScore
}
