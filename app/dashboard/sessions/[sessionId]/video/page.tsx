'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { Session } from '@/lib/types'
import { Video, VideoOff, PhoneOff, ArrowLeft, Clock, User, BookOpen } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { format } from 'date-fns'

export default function VideoCallPage() {
  const { user } = useAuth()
  const params = useParams()
  const sessionId = params.sessionId as string
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [callActive, setCallActive] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (sessionId) fetchSession()
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [sessionId])

  const fetchSession = async () => {
    try {
      const { data, error } = await supabase
        .from('sessions')
        .select('*, course:courses(*), teacher:users!sessions_teacher_id_fkey(*), learner:users!sessions_learner_id_fkey(*)')
        .eq('id', sessionId).single()
      if (error) throw error
      setSession(data as Session)
    } catch (error) {
      console.error('Error fetching session:', error)
    } finally {
      setLoading(false)
    }
  }

  const startCall = () => {
    setCallActive(true)
    timerRef.current = setInterval(() => {
      setElapsed(prev => prev + 1)
    }, 1000)
  }

  const endCall = () => {
    setCallActive(false)
    if (timerRef.current) clearInterval(timerRef.current)
  }

  const formatElapsed = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0')
    const s = (seconds % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  const roomName = `xskill-session-${sessionId}`
  const jitsiUrl = `https://meet.jit.si/${roomName}#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&config.startWithVideoMuted=false&userInfo.displayName=${encodeURIComponent(user?.name || 'User')}`

  const otherUser = session?.teacher_id === user?.id ? session?.learner : session?.teacher

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="text-center py-20">
        <VideoOff className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Session Not Found</h2>
        <Link href="/dashboard/sessions" className="text-primary-600 hover:text-primary-700 font-medium">Back to Sessions</Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/sessions" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Video Session</h1>
            <p className="text-sm text-gray-500">{session.course?.title}</p>
          </div>
        </div>
        {callActive && (
          <div className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-full">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
            <span className="font-mono font-semibold">{formatElapsed(elapsed)}</span>
          </div>
        )}
      </div>

      {/* Session Info Bar */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <BookOpen className="w-4 h-4 text-primary-500" />
          <span className="font-medium">{session.course?.title}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <User className="w-4 h-4 text-accent-500" />
          <span>With <strong>{otherUser?.name || 'Partner'}</strong></span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Clock className="w-4 h-4" />
          <span>{session.duration_minutes} min session</span>
        </div>
        {session.scheduled_at && (
          <div className="text-sm text-gray-500">
            Scheduled: {format(new Date(session.scheduled_at), 'MMM dd, yyyy • h:mm a')}
          </div>
        )}
      </div>

      {/* Video Area */}
      {!callActive ? (
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl overflow-hidden shadow-xl aspect-video flex items-center justify-center">
          <div className="text-center">
            <div className="w-24 h-24 mx-auto mb-6 bg-white/10 backdrop-blur rounded-full flex items-center justify-center">
              <Video className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Ready to Connect?</h2>
            <p className="text-gray-400 mb-8 max-w-md">
              Click the button below to join a video call with {otherUser?.name || 'your partner'}.
              Make sure your camera and microphone are ready.
            </p>
            <button
              onClick={startCall}
              className="px-8 py-4 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl text-lg font-semibold hover:shadow-xl hover:scale-105 transition-all flex items-center gap-3 mx-auto"
            >
              <Video className="w-6 h-6" />
              Start Video Call
            </button>
          </div>
        </div>
      ) : (
        <div className="relative">
          {/* Jitsi iframe */}
          <div className="bg-black rounded-2xl overflow-hidden shadow-xl" style={{ height: 'calc(100vh - 20rem)' }}>
            <iframe
              src={jitsiUrl}
              className="w-full h-full border-0"
              allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
              title="Video Call"
            />
          </div>

          {/* End Call Bar */}
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
            <div className="flex items-center justify-center">
              <button
                onClick={endCall}
                className="flex items-center gap-2 px-6 py-3 bg-red-500 text-white rounded-full hover:bg-red-600 transition-all shadow-lg hover:shadow-xl"
              >
                <PhoneOff className="w-5 h-5" />
                End Call
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tips */}
      {!callActive && (
        <div className="bg-gradient-to-r from-primary-50 to-accent-50 rounded-xl p-5 border border-primary-100">
          <h3 className="font-semibold text-gray-900 mb-3">Tips for a Great Session</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-start gap-2">
              <span className="text-primary-500 font-bold mt-0.5">•</span>
              Find a quiet space with good lighting
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary-500 font-bold mt-0.5">•</span>
              Test your microphone and camera before starting
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary-500 font-bold mt-0.5">•</span>
              Have your learning materials ready
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary-500 font-bold mt-0.5">•</span>
              Share your screen if needed (Jitsi supports screen sharing)
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}
