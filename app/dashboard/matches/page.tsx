'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { User } from '@/lib/types'
import { Users, MessageCircle, Calendar, Award, Sparkles, BookOpen, XCircle } from 'lucide-react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

interface MatchWithUsers {
  id: string
  user1_id: string
  user2_id: string
  created_at: string
  user1: User
  user2: User
  conversation: { id: string }[]
}

export default function MatchesPage() {
  const { user } = useAuth()
  const [matches, setMatches] = useState<MatchWithUsers[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) fetchMatches()
  }, [user])

  const fetchMatches = async () => {
    if (!user) return
    try {
      const { data, error } = await supabase
        .from('matches')
        .select('*, user1:users!matches_user1_id_fkey(*), user2:users!matches_user2_id_fkey(*), conversation:conversations(id)')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
        .order('created_at', { ascending: false })
      if (error) throw error
      setMatches((data as MatchWithUsers[]) || [])
    } catch (error) {
      console.error('Error fetching matches:', error)
    } finally {
      setLoading(false)
    }
  }

  const getOtherUser = (match: MatchWithUsers): User =>
    match.user1_id === user?.id ? match.user2 : match.user1

  const handleUnmatch = async (matchId: string, otherUserId: string) => {
    if (!confirm("Are you sure you want to unmatch? This will delete your conversation history permanently.")) return;

    try {
      // 1. Delete the match (cascades to conversations)
      const { error: matchError } = await supabase
        .from('matches')
        .delete()
        .eq('id', matchId);

      if (matchError) throw matchError;

      // 2. Delete the underlying right-swipes so they can appear in Discover again
      await supabase
        .from('swipes')
        .delete()
        .or(`and(swiper_id.eq.${user?.id},target_id.eq.${otherUserId}),and(swiper_id.eq.${otherUserId},target_id.eq.${user?.id})`);

      setMatches(matches.filter(m => m.id !== matchId));
      toast.success('Unmatched successfully');
    } catch (error) {
      console.error('Error unmatching:', error);
      toast.error('Failed to unmatch');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Matches</h1>
          <p className="text-gray-600 mt-1">{matches.length} skill partner{matches.length !== 1 ? 's' : ''}</p>
        </div>
        <Link href="/dashboard/discover" className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-lg hover:shadow-lg transition-all">
          <Sparkles className="w-5 h-5" /> Discover More
        </Link>
      </div>

      {matches.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 shadow-sm text-center border border-gray-200">
          <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Matches Yet</h3>
          <p className="text-gray-600 mb-6">Start swiping on the Discover page to find skill partners!</p>
          <Link href="/dashboard/discover" className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-xl hover:shadow-lg transition-all">
            <Sparkles className="w-5 h-5" /> Start Discovering
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {matches.map((match) => {
            const other = getOtherUser(match)
            const convId = match.conversation?.[0]?.id
            const complementary = (other.skills_offered || []).filter(s =>
              (user?.skills_learning || []).some(ml => ml.toLowerCase() === s.toLowerCase())
            )
            return (
              <div key={match.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-lg hover:border-primary-200 transition-all">
                <div className="bg-gradient-to-r from-primary-500 to-accent-500 p-5 text-white">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold border-2 border-white/30">
                      {(other.name || other.email)?.[0]?.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-lg truncate">{other.name || 'Anonymous'}</h3>
                      <div className="flex items-center gap-2 text-sm text-white/80">
                        <span className="capitalize">{other.user_role}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1"><Award className="w-3.5 h-3.5" />{other.x_score}</span>
                      </div>
                    </div>
                    <span className="text-xs text-white/60">{format(new Date(match.created_at), 'MMM dd')}</span>
                    <button 
                      onClick={() => handleUnmatch(match.id, other.id)}
                      className="ml-auto p-1.5 bg-white/10 hover:bg-red-500 hover:text-white rounded-full transition-colors text-white/80"
                      title="Unmatch"
                    >
                      <XCircle className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="p-5 space-y-4">
                  {other.bio && <p className="text-sm text-gray-600 line-clamp-2">{other.bio}</p>}
                  {complementary.length > 0 && (
                    <div className="bg-green-50 rounded-lg p-3">
                      <p className="text-xs font-semibold text-green-700 mb-2 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" />Can teach you</p>
                      <div className="flex flex-wrap gap-1.5">
                        {complementary.map(skill => (
                          <span key={skill} className="px-2.5 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">{skill}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {other.skills_offered && other.skills_offered.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-1.5 flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" />All skills offered</p>
                      <div className="flex flex-wrap gap-1.5">
                        {other.skills_offered.slice(0, 5).map(skill => (
                          <span key={skill} className="px-2.5 py-1 bg-primary-50 text-primary-700 rounded-full text-xs font-medium">{skill}</span>
                        ))}
                        {other.skills_offered.length > 5 && <span className="px-2.5 py-1 bg-gray-100 text-gray-500 rounded-full text-xs">+{other.skills_offered.length - 5} more</span>}
                      </div>
                    </div>
                  )}
                  <div className="flex gap-3 pt-2">
                    <Link href={convId ? `/dashboard/messages/${convId}` : '/dashboard/messages'} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-500 text-white rounded-xl hover:bg-primary-600 transition-colors text-sm font-medium">
                      <MessageCircle className="w-4 h-4" /> Message
                    </Link>
                    <Link href="/dashboard/courses" className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border-2 border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium">
                      <Calendar className="w-4 h-4" /> Book Session
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
