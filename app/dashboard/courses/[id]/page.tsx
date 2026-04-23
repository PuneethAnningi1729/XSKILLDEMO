'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { Course, User } from '@/lib/types'
import { Calendar, Clock, ArrowLeft, Star, Award, CheckCircle, Heart, UserPlus } from 'lucide-react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'
import { sessionCreateSchema } from '@/lib/validations'

export default function CourseDetailsPage({ params }: { params: { id: string } }) {
  const { user, refreshUser } = useAuth()
  const router = useRouter()
  const [course, setCourse] = useState<Course | null>(null)
  const [teachers, setTeachers] = useState<User[]>([])
  const [matches, setMatches] = useState<string[]>([])
  const [likes, setLikes] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [booking, setBooking] = useState(false)
  const [selectedTeacher, setSelectedTeacher] = useState<string | null>(null)
  const [scheduledAt, setScheduledAt] = useState('')
  
  // Expertise modal state
  const [showExpertiseModal, setShowExpertiseModal] = useState(false)
  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([])

  useEffect(() => {
    fetchCourseDetails()
  }, [params.id, user])

  const fetchCourseDetails = async () => {
    try {
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .select('*')
        .eq('id', params.id)
        .single()

      if (courseError) throw courseError
      setCourse(courseData as Course)

      if (user) {
        // Fetch matches
        const { data: matchedData } = await supabase
          .from('matches')
          .select('*')
          .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
          
        const matchedIds = (matchedData || []).map(m => m.user1_id === user.id ? m.user2_id : m.user1_id)
        setMatches(matchedIds)

        // Fetch likes
        const { data: swipeData } = await supabase
          .from('swipes')
          .select('target_id')
          .eq('swiper_id', user.id)
          .eq('direction', 'right')

        const likedIds = (swipeData || []).map(s => s.target_id)
        setLikes(likedIds)
      }

      // Find teachers for this topic (users with teacher role or verified, matching skills_offered)
      const { data: teachersData, error: teachersError } = await supabase
        .from('users')
        .select('*')
        .in('user_role', ['teacher', 'swapper'])
        .contains('skills_offered', [courseData.title])

      if (!teachersError && teachersData) {
        setTeachers(teachersData as User[])
      }
    } catch (error) {
      console.error('Error fetching course:', error)
      toast.error('Course not found')
    } finally {
      setLoading(false)
    }
  }

  const handleLike = async (teacherId: string) => {
    if (!user) return
    const { error } = await supabase
      .from('swipes')
      .insert({ swiper_id: user.id, target_id: teacherId, direction: 'right' })
      
    if (!error) {
      toast.success('Liked teacher! Waiting for them to match.')
      setLikes(prev => [...prev, teacherId])
      fetchCourseDetails()
    } else {
      toast.error('Failed to like teacher.')
    }
  }

  const openExpertiseModal = () => {
    if (!user || !course) return
    const currentLevels = user.expertise_levels?.[course.title] || []
    setSelectedExpertise(currentLevels)
    setShowExpertiseModal(true)
  }

  const toggleExpertise = (level: string) => {
    setSelectedExpertise(prev => 
      prev.includes(level) ? prev.filter(l => l !== level) : [...prev, level]
    )
  }

  const saveExpertise = async () => {
    if (!user || !course) return
    
    const currentSkills = user.skills_offered || []
    let newSkills = [...currentSkills]
    
    // If they selected at least one level, ensure topic is in skills_offered
    if (selectedExpertise.length > 0 && !newSkills.includes(course.title)) {
      newSkills.push(course.title)
    } 
    // If they removed all levels, remove from skills_offered
    else if (selectedExpertise.length === 0 && newSkills.includes(course.title)) {
      newSkills = newSkills.filter(s => s !== course.title)
    }

    const newExpertiseLevels = {
      ...(user.expertise_levels || {}),
      [course.title]: selectedExpertise
    }

    // Clean up empty arrays
    if (selectedExpertise.length === 0) {
      delete newExpertiseLevels[course.title]
    }

    const { error } = await supabase
      .from('users')
      .update({ 
        skills_offered: newSkills,
        expertise_levels: newExpertiseLevels
      })
      .eq('id', user.id)
    
    if (!error) {
      toast.success(selectedExpertise.length > 0 ? 'Expertise updated!' : 'Removed from offered skills')
      setShowExpertiseModal(false)
      await refreshUser()
      fetchCourseDetails()
    } else {
      toast.error('Failed to update skills')
    }
  }

  const handleBookSession = async () => {
    if (!user) return toast.error('Please sign in to book')
    if (!selectedTeacher) return toast.error('Please select a teacher')
    if (!scheduledAt) return toast.error('Please select a date and time')

    // Check credits
    if (user.credits < 1) {
      return toast.error('You need at least 1 credit to book a session. Teach a skill to earn credits!')
    }

    setBooking(true)
    try {
      const validatedData = sessionCreateSchema.parse({
        course_id: course?.id,
        teacher_id: selectedTeacher,
        scheduled_at: new Date(scheduledAt).toISOString(),
        duration_minutes: 60,
        notes: 'Session booked via topic page'
      })

      const { error } = await supabase
        .from('sessions')
        .insert({
          ...validatedData,
          learner_id: user.id
        })

      if (error) throw error

      toast.success('Session booked successfully! Awaiting teacher confirmation.')
      router.push('/dashboard/sessions')
    } catch (error: any) {
      if (error.errors) {
        toast.error(error.errors[0].message)
      } else {
        console.error('Error booking session:', error)
        toast.error('Failed to book session')
      }
    } finally {
      setBooking(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (!course) return null

  const isTeacherOrSwapper = user?.user_role === 'teacher' || user?.user_role === 'swapper'
  const canTeachThis = user?.skills_offered?.includes(course.title)

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <Link href="/dashboard/courses" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-700">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Catalog
      </Link>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="h-64 bg-gradient-to-br from-primary-100 to-accent-100 relative">
          {course.image_url && (
            <img src={course.image_url} alt={course.title} className="w-full h-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white flex flex-col md:flex-row md:justify-between md:items-end gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">{course.title}</h1>
            </div>
            
            {isTeacherOrSwapper && (
              <button 
                onClick={openExpertiseModal}
                className={`px-4 py-2 rounded-lg font-bold transition-all flex items-center gap-2 w-fit ${
                  canTeachThis 
                    ? 'bg-white text-primary-600 hover:bg-gray-100' 
                    : 'bg-primary-500 text-white hover:bg-primary-600'
                }`}
              >
                {canTeachThis ? <CheckCircle className="w-5 h-5"/> : <UserPlus className="w-5 h-5"/>}
                {canTeachThis ? "I Teach This" : "I Can Teach This"}
              </button>
            )}
          </div>
        </div>

        <div className="p-8 grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            <div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">About this topic</h3>
              <p className="text-gray-600 leading-relaxed">{course.description}</p>
            </div>
            
            <div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">Available Teachers</h3>
              {teachers.length === 0 ? (
                <p className="text-gray-500">No teachers have claimed this topic yet.</p>
              ) : (
                <div className="grid gap-3">
                  {teachers.filter(t => t.id !== user?.id).map(teacher => {
                    const isMatched = matches.includes(teacher.id)
                    const isLiked = likes.includes(teacher.id)

                    return (
                      <div 
                        key={teacher.id} 
                        onClick={() => isMatched ? setSelectedTeacher(teacher.id) : null}
                        className={`p-4 rounded-xl border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          isMatched ? 'cursor-pointer hover:border-primary-200' : ''
                        } ${
                          selectedTeacher === teacher.id ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-accent-400 flex items-center justify-center text-white font-bold">
                            {(teacher.name || teacher.email)?.[0]?.toUpperCase() || '?'}
                          </div>
                          <div>
                            <h4 className="font-bold text-gray-900">{teacher.name || 'Anonymous'}</h4>
                            <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                              <span className="flex items-center gap-1"><Award className="w-3 h-3"/> XScore: {teacher.x_score}</span>
                              {teacher.is_verified_teacher && <span className="flex items-center gap-1 text-green-600"><CheckCircle className="w-3 h-3"/> Verified</span>}
                            </div>
                            {teacher.expertise_levels?.[course.title] && teacher.expertise_levels[course.title].length > 0 && (
                              <div className="flex gap-1">
                                {teacher.expertise_levels[course.title].map(level => (
                                  <span key={level} className="text-[10px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full capitalize border border-gray-200">
                                    {level}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div>
                          {isMatched ? (
                            <span className="inline-block px-3 py-1 bg-green-100 text-green-700 text-sm font-semibold rounded-lg">
                              Matched! Select to Book
                            </span>
                          ) : isLiked ? (
                            <span className="inline-block px-3 py-1 bg-gray-100 text-gray-600 text-sm font-medium rounded-lg">
                              Pending Match...
                            </span>
                          ) : (
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleLike(teacher.id); }}
                              className="flex items-center gap-2 px-3 py-1.5 bg-primary-50 text-primary-600 hover:bg-primary-100 font-semibold rounded-lg text-sm transition-colors"
                            >
                              <Heart className="w-4 h-4" /> Like Teacher
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  {teachers.filter(t => t.id !== user?.id).length === 0 && (
                     <p className="text-gray-500">You are the only teacher for this topic so far!</p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 h-fit space-y-6">
            <h3 className="font-bold text-gray-900">Book Session</h3>
            
            {!selectedTeacher ? (
              <div className="text-center p-6 border-2 border-dashed border-gray-300 rounded-xl bg-white">
                <p className="text-gray-500 text-sm">Select a matched teacher to continue booking.</p>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Schedule Date & Time</label>
                  <input 
                    type="datetime-local" 
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>

                <div className="pt-4 border-t border-gray-200">
                  <div className="flex justify-between items-center mb-4 text-sm">
                    <span className="text-gray-600">Cost</span>
                    <span className="font-bold text-gray-900">1 Credit</span>
                  </div>
                  <div className="flex justify-between items-center mb-6 text-sm">
                    <span className="text-gray-600">Your Balance</span>
                    <span className={`font-bold ${user?.credits && user.credits > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {user?.credits || 0} Credits
                    </span>
                  </div>
                  
                  <button 
                    onClick={handleBookSession}
                    disabled={booking || !selectedTeacher || !scheduledAt}
                    className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {booking ? 'Booking...' : 'Confirm Booking'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Expertise Modal */}
      {showExpertiseModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full animate-bounce-in shadow-2xl">
            <h2 className="text-2xl font-bold mb-2">Teaching Expertise</h2>
            <p className="text-gray-600 mb-6">At what level are you comfortable teaching {course.title}?</p>
            
            <div className="space-y-3 mb-8">
              {['beginner', 'intermediate', 'advanced'].map(level => (
                <label key={level} className={`flex items-center p-4 border rounded-xl cursor-pointer transition-all ${
                  selectedExpertise.includes(level) ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:bg-gray-50'
                }`}>
                  <input 
                    type="checkbox" 
                    checked={selectedExpertise.includes(level)}
                    onChange={() => toggleExpertise(level)}
                    className="w-5 h-5 text-primary-600 rounded focus:ring-primary-500"
                  />
                  <div className="ml-3">
                    <span className="block font-semibold text-gray-900 capitalize">{level}</span>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => setShowExpertiseModal(false)}
                className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={saveExpertise}
                className="flex-1 py-3 bg-primary-600 text-white rounded-xl font-semibold hover:bg-primary-700 transition-colors"
              >
                Save
              </button>
            </div>
            
            {canTeachThis && selectedExpertise.length === 0 && (
              <p className="text-sm text-red-500 text-center mt-4">
                Saving with no levels selected will remove you from teaching this topic.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
