'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { User } from '@/lib/types'
import { Heart, X, Sparkles, BookOpen, Award, ChevronRight, Users, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import Link from 'next/link'

export default function DiscoverPage() {
  const { user } = useAuth()
  const [suggestions, setSuggestions] = useState<User[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [swiping, setSwiping] = useState<'left' | 'right' | null>(null)
  const [matchPopup, setMatchPopup] = useState<User | null>(null)

  const fetchSuggestions = useCallback(async () => {
    if (!user) return

    setLoading(true)
    try {
      // Get users who have skills the current user wants to learn
      // AND who the current user hasn't already swiped on
      const { data: existingSwipes } = await supabase
        .from('swipes')
        .select('target_id')
        .eq('swiper_id', user.id)

      const swipedIds = (existingSwipes || []).map(s => s.target_id)
      swipedIds.push(user.id) // exclude self

      // Fetch potential matches
      let query = supabase
        .from('users')
        .select('*')
        .not('id', 'in', `(${swipedIds.join(',')})`)

      const userLearning = user.skills_learning || []
      
      // If user is learning skills, we try to find exact matches first
      // using Supabase array overlaps
      if (userLearning.length > 0) {
        const { data: matchedUsers, error: matchError } = await supabase
          .from('users')
          .select('*')
          .not('id', 'in', `(${swipedIds.join(',')})`)
          .overlaps('skills_offered', userLearning)
          .limit(20)
          
        if (!matchError && matchedUsers && matchedUsers.length > 0) {
          // If we found matches, fetch some random non-matches to fill out the list
          const matchIds = matchedUsers.map(u => u.id)
          const allExcluded = [...swipedIds, ...matchIds, user.id]
          
          const { data: otherUsers } = await supabase
            .from('users')
            .select('*')
            .not('id', 'in', `(${allExcluded.join(',')})`)
            .limit(30)
            
          let filtered = [...matchedUsers, ...(otherUsers || [])] as User[]
          setSuggestions(filtered)
          setCurrentIndex(0)
          setLoading(false)
          return
        }
      }

      // Fallback if no specific matches found
      const { data: allUsers, error } = await query.limit(50)

      if (error) throw error

      setSuggestions((allUsers || []) as User[])
      setCurrentIndex(0)
    } catch (error) {
      console.error('Error fetching suggestions:', error)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (user) {
      fetchSuggestions()
    }
  }, [user, fetchSuggestions])

  const handleSwipe = async (direction: 'left' | 'right') => {
    if (!user || currentIndex >= suggestions.length) return

    const target = suggestions[currentIndex]
    setSwiping(direction)

    // Animate out
    await new Promise(resolve => setTimeout(resolve, 300))

    try {
      // Record swipe
      const { error: swipeError } = await supabase
        .from('swipes')
        .insert({
          swiper_id: user.id,
          target_id: target.id,
          direction,
        })

      if (swipeError) throw swipeError

      if (direction === 'right') {
        // Check if target has already swiped right on us
        const { data: reciprocal } = await supabase
          .from('swipes')
          .select('*')
          .eq('swiper_id', target.id)
          .eq('target_id', user.id)
          .eq('direction', 'right')
          .single()

        if (reciprocal) {
          // It's a match! Create match and conversation
          const user1_id = user.id < target.id ? user.id : target.id
          const user2_id = user.id < target.id ? target.id : user.id

          const { data: matchData, error: matchError } = await supabase
            .from('matches')
            .insert({ user1_id, user2_id })
            .select()
            .single()

          if (matchError) throw matchError

          // Create conversation for the match
          await supabase
            .from('conversations')
            .insert({ match_id: matchData.id })

          setMatchPopup(target)
        }
      }
    } catch (error: any) {
      console.error('Error recording swipe:', error)
      if (!error.message?.includes('duplicate')) {
        toast.error('Something went wrong')
      }
    }

    setSwiping(null)
    setCurrentIndex(prev => prev + 1)
  }

  const currentUser = suggestions[currentIndex]

  const getComplementarySkills = (target: User) => {
    const userLearning = user?.skills_learning || []
    const targetOffered = target.skills_offered || []
    return targetOffered.filter(s =>
      userLearning.some(ul => ul.toLowerCase() === s.toLowerCase())
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900">Discover Skills</h1>
        <p className="text-gray-600 mt-1">Find people to swap skills with</p>
      </div>

      {/* Match Popup */}
      {matchPopup && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center animate-bounce-in shadow-2xl">
            <div className="relative mb-6">
              <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
                <Sparkles className="w-12 h-12 text-white" />
              </div>
            </div>
            <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-primary-600 to-accent-500 bg-clip-text text-transparent">
              It&apos;s a Match! 🎉
            </h2>
            <p className="text-gray-600 mb-6">
              You and <strong>{matchPopup.name || matchPopup.email}</strong> both want to connect!
            </p>
            <div className="flex gap-3">
              <Link
                href="/dashboard/messages"
                className="flex-1 px-6 py-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
              >
                Send Message
              </Link>
              <button
                onClick={() => setMatchPopup(null)}
                className="flex-1 px-6 py-3 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all"
              >
                Keep Swiping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Swipe Card */}
      {currentUser ? (
        <div className="relative">
          <div
            className={`bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden transition-all duration-300 ${
              swiping === 'left' ? '-translate-x-full opacity-0 rotate-[-15deg]' :
              swiping === 'right' ? 'translate-x-full opacity-0 rotate-[15deg]' : ''
            }`}
          >
            {/* Profile Header */}
            <div className="bg-gradient-to-br from-primary-500 to-accent-500 p-8 text-white relative">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-3xl font-bold border-2 border-white/30">
                  {currentUser.avatar_url ? (
                    <img src={currentUser.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    (currentUser.name || currentUser.email)?.[0]?.toUpperCase() || '?'
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold">{currentUser.name || 'Anonymous'}</h2>
                    {getComplementarySkills(currentUser).length > 0 && (
                      <span className="px-2 py-1 bg-gradient-to-r from-yellow-400 to-yellow-500 text-white text-xs font-bold rounded-full shadow-sm flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> Top Match
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-2 py-0.5 bg-white/20 rounded-full text-sm capitalize">
                      {currentUser.user_role}
                    </span>
                    <span className="flex items-center gap-1 text-sm">
                      <Award className="w-4 h-4" />
                      XScore: {currentUser.x_score}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bio */}
            <div className="p-6 space-y-4">
              {currentUser.bio && (
                <p className="text-gray-600 italic">&quot;{currentUser.bio}&quot;</p>
              )}

              {/* Complementary Skills */}
              {getComplementarySkills(currentUser).length > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                  <h4 className="font-semibold text-green-800 mb-2 flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    Skills You Want to Learn
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {getComplementarySkills(currentUser).map(skill => (
                      <span key={skill} className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                        ✓ {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Skills Offered */}
              {currentUser.skills_offered && currentUser.skills_offered.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary-600" />
                    Can Teach
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {currentUser.skills_offered.map(skill => (
                      <span key={skill} className="px-3 py-1 bg-primary-50 text-primary-700 rounded-full text-sm font-medium">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Skills Learning */}
              {currentUser.skills_learning && currentUser.skills_learning.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-accent-600" />
                    Wants to Learn
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {currentUser.skills_learning.map(skill => (
                      <span key={skill} className="px-3 py-1 bg-accent-50 text-accent-700 rounded-full text-sm font-medium">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="p-6 pt-0 flex items-center justify-center gap-8">
              <button
                onClick={() => handleSwipe('left')}
                className="group w-16 h-16 rounded-full border-2 border-red-200 bg-white flex items-center justify-center hover:bg-red-50 hover:border-red-400 hover:scale-110 transition-all shadow-md"
                disabled={!!swiping}
              >
                <X className="w-8 h-8 text-red-400 group-hover:text-red-500" />
              </button>
              <button
                onClick={() => handleSwipe('right')}
                className="group w-20 h-20 rounded-full bg-gradient-to-r from-primary-500 to-accent-500 flex items-center justify-center hover:scale-110 transition-all shadow-lg hover:shadow-xl"
                disabled={!!swiping}
              >
                <Heart className="w-10 h-10 text-white" />
              </button>
            </div>
          </div>

          {/* Card counter */}
          <p className="text-center text-sm text-gray-500 mt-4">
            {currentIndex + 1} of {suggestions.length} suggestions
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-12 shadow-sm text-center border border-gray-200">
          <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No More Suggestions</h3>
          <p className="text-gray-600 mb-6">
            {suggestions.length === 0
              ? 'Make sure you\'ve added skills to your profile to get matched!'
              : 'You\'ve seen all available users. Check back later for new people!'}
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={fetchSuggestions}
              className="flex items-center gap-2 px-6 py-3 bg-primary-500 text-white rounded-xl hover:bg-primary-600 transition-colors"
            >
              <RefreshCw className="w-5 h-5" />
              Refresh
            </button>
            <Link
              href="/dashboard/matches"
              className="flex items-center gap-2 px-6 py-3 border-2 border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors"
            >
              View Matches
              <ChevronRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      )}

      {/* How It Works */}
      <div className="bg-gradient-to-r from-primary-50 to-accent-50 rounded-2xl p-6 border border-primary-100">
        <h3 className="font-semibold text-gray-900 mb-3">How Skill Matching Works</h3>
        <div className="space-y-2 text-sm text-gray-600">
          <p className="flex items-start gap-2">
            <Heart className="w-4 h-4 text-primary-500 mt-0.5 flex-shrink-0" />
            Swipe right on people whose skills interest you
          </p>
          <p className="flex items-start gap-2">
            <X className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
            Swipe left to skip and see the next person
          </p>
          <p className="flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-accent-500 mt-0.5 flex-shrink-0" />
            When both of you swipe right, it&apos;s a match! You can chat and schedule sessions.
          </p>
        </div>
      </div>
    </div>
  )
}
