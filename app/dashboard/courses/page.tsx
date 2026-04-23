'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { Course } from '@/lib/types'
import { BookOpen, Search, Filter, Heart } from 'lucide-react'
import Link from 'next/link'
import toast from 'react-hot-toast'

export default function CoursesPage() {
  const { user, refreshUser } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [teacherCounts, setTeacherCounts] = useState<Record<string, number>>({})
  const [learnerCounts, setLearnerCounts] = useState<Record<string, number>>({})
  const [availableDifficulties, setAvailableDifficulties] = useState<Record<string, string[]>>({})
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedDifficulty, setSelectedDifficulty] = useState('all')

  useEffect(() => {
    fetchCourses()
  }, [])

  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setCourses((data as Course[]) || [])

      const { data: usersData } = await supabase
        .from('users')
        .select('skills_offered, expertise_levels, skills_learning, user_role')

      const tCounts: Record<string, number> = {}
      const lCounts: Record<string, number> = {}
      const diffs: Record<string, Set<string>> = {}

      if (usersData) {
        usersData.forEach(u => {
          if (u.user_role === 'teacher' || u.user_role === 'swapper') {
            u.skills_offered?.forEach((skill: string) => {
              tCounts[skill] = (tCounts[skill] || 0) + 1
              if (u.expertise_levels && u.expertise_levels[skill]) {
                if (!diffs[skill]) diffs[skill] = new Set()
                u.expertise_levels[skill].forEach((level: string) => diffs[skill].add(level))
              }
            })
          }
          
          u.skills_learning?.forEach((skill: string) => {
            lCounts[skill] = (lCounts[skill] || 0) + 1
          })
        })
      }

      const parsedDiffs: Record<string, string[]> = {}
      Object.keys(diffs).forEach(k => {
        parsedDiffs[k] = Array.from(diffs[k])
      })

      setTeacherCounts(tCounts)
      setLearnerCounts(lCounts)
      setAvailableDifficulties(parsedDiffs)
    } catch (error) {
      console.error('Error fetching topics:', error)
    } finally {
      setLoading(false)
    }
  }

  const categories = ['all', ...Array.from(new Set(courses.map(c => c.category)))]

  const filteredCourses = courses.filter(course => {
    const matchesSearch = course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         course.description?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = selectedCategory === 'all' || course.category === selectedCategory
    
    return matchesSearch && matchesCategory
  })

  const toggleInterest = async (e: React.MouseEvent, course: Course) => {
    e.preventDefault()
    if (!user) return

    try {
      const currentSkills = user.skills_learning || []
      const isInterested = currentSkills.includes(course.title)
      
      const newSkills = isInterested 
        ? currentSkills.filter(s => s !== course.title) 
        : [...currentSkills, course.title]

      const { error } = await supabase
        .from('users')
        .update({ skills_learning: newSkills })
        .eq('id', user.id)

      if (error) throw error
      
      await refreshUser()
      toast.success(isInterested ? 'Removed from interests' : 'Added to interests!')
    } catch (error) {
      console.error(error)
      toast.error('Failed to update interests')
    }
  }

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
          <h1 className="text-3xl font-bold text-gray-900">Explore Topics</h1>
          <p className="text-gray-600 mt-1">Discover skills you want to learn</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          {/* Category Filter */}
          <div className="w-full md:w-48">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat === 'all' ? 'All Categories' : cat}</option>
              ))}
            </select>
          </div>

          {/* Removed Difficulty Filter */}
        </div>

        <div className="flex items-center justify-between text-sm">
          <p className="text-gray-600">
            Showing <span className="font-semibold">{filteredCourses.length}</span> of <span className="font-semibold">{courses.length}</span> topics
          </p>
          {(searchQuery || selectedCategory !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('')
                setSelectedCategory('all')
              }}
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Courses Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white rounded-xl p-12 shadow-sm text-center">
          <BookOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No topics found</h3>
          <p className="text-gray-600">Try adjusting your filters or search query</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Link
              key={course.id}
              href={`/dashboard/courses/${course.id}`}
              className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all border border-gray-200 hover:border-primary-300"
            >
              <div className="aspect-video bg-gradient-to-br from-primary-100 to-accent-100 relative overflow-hidden">
                {course.image_url ? (
                  <img 
                    src={course.image_url} 
                    alt={course.title} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <BookOpen className="w-16 h-16 text-primary-400" />
                  </div>
                )}
                <div className="absolute top-3 left-3 z-10 group/heart">
                  <button 
                    onClick={(e) => toggleInterest(e, course)}
                    className="p-2 bg-white/80 backdrop-blur-sm rounded-full hover:bg-white shadow-sm transition-all"
                  >
                    <Heart 
                      className={`w-5 h-5 ${user?.skills_learning?.includes(course.title) ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} 
                    />
                  </button>
                  <div className="absolute top-1/2 -translate-y-1/2 left-full ml-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover/heart:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                    {user?.skills_learning?.includes(course.title) ? 'Not Interested' : "I'm Interested"}
                  </div>
                </div>
                <div className="absolute top-3 right-3 flex flex-col gap-1 items-end">
                  {availableDifficulties[course.title]?.map(diff => (
                    <span key={diff} className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shadow-sm ${
                      diff === 'beginner' ? 'bg-green-100 text-green-800' :
                      diff === 'intermediate' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {diff}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-6">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs px-2 py-1 bg-primary-100 text-primary-800 rounded-full font-medium">
                    {course.category}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-gray-900 group-hover:text-primary-600 transition-colors mb-2">
                  {course.title}
                </h3>

                <p className="text-sm text-gray-600 line-clamp-2 mb-4">
                  {course.description}
                </p>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-4 text-xs text-gray-500 font-medium">
                    <span>{teacherCounts[course.title] || 0} teaching</span>
                    <span>{learnerCounts[course.title] || 0} interested</span>
                  </div>
                  <span className="text-sm font-semibold text-primary-600 group-hover:text-primary-700">
                    View Topic →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
