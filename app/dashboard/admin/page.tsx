'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import { Check, X, Trash2, ExternalLink } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

export default function AdminPage() {
  const [pin, setPin] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [applications, setApplications] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const { user } = useAuth()

  useEffect(() => {
    if (isAuthenticated) {
      fetchApplications()
    }
  }, [isAuthenticated])

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (pin === '1111') {
      setIsAuthenticated(true)
    } else {
      toast.error('Incorrect PIN')
      setPin('')
    }
  }

  const fetchApplications = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('teacher_applications')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching applications:', error)
      toast.error('Failed to fetch applications')
    } else {
      setApplications(data || [])
    }
    setLoading(false)
  }

  const handleApprove = async (appId: string, userId: string) => {
    const { error } = await supabase
      .from('teacher_applications')
      .update({ status: 'approved' })
      .eq('id', appId)

    if (error) {
      toast.error('Failed to approve application')
      return
    }

    // Update user status
    const { error: userError } = await supabase
      .from('users')
      .update({ teacher_status: 'approved', user_role: 'teacher' })
      .eq('id', userId)

    if (userError) {
      toast.error('Failed to update user profile')
      return
    }

    toast.success('Application approved')
    fetchApplications()
  }

  const handleReject = async (appId: string, userId: string) => {
    const { error } = await supabase
      .from('teacher_applications')
      .update({ status: 'rejected' })
      .eq('id', appId)

    if (error) {
      toast.error('Failed to reject application')
      return
    }

    // Update user status
    const { error: userError } = await supabase
      .from('users')
      .update({ teacher_status: 'rejected' })
      .eq('id', userId)

    if (userError) {
      toast.error('Failed to update user profile')
      return
    }

    toast.success('Application rejected')
    fetchApplications()
  }

  const handleWipeSwipes = async () => {
    if (!window.confirm('Are you sure you want to wipe all left-swipes? This will make profiles you previously skipped visible again.')) return

    const { error } = await supabase
      .from('swipes')
      .delete()
      .eq('direction', 'left')

    if (error) {
      toast.error('Failed to wipe left-swipes')
      console.error(error)
    } else {
      toast.success('Successfully wiped all left-swipes!')
    }
  }

  if (!user) return null

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <form onSubmit={handlePinSubmit} className="bg-white p-10 rounded-2xl shadow-xl border border-gray-100 max-w-sm w-full relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary-400 to-primary-600"></div>
          <h2 className="text-2xl font-bold mb-2 text-center text-gray-800">Admin Access</h2>
          <p className="text-sm text-gray-500 text-center mb-8">Enter your PIN to access the control panel</p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="****"
            className="w-full px-4 py-4 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 mb-6 text-center tracking-[0.5em] text-2xl font-mono shadow-inner"
            autoFocus
          />
          <button type="submit" className="w-full py-3.5 bg-primary-500 text-white font-semibold rounded-xl hover:bg-primary-600 transition-all hover:shadow-md active:scale-[0.98]">
            Unlock Dashboard
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">System Administration</h1>
          <p className="text-gray-500 mt-1">Review verifications and manage platform state.</p>
        </div>
        <button 
          onClick={handleWipeSwipes}
          className="flex items-center px-5 py-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 rounded-xl transition-colors font-medium border border-red-100 shadow-sm whitespace-nowrap"
        >
          <Trash2 className="w-5 h-5 mr-2" />
          Wipe Left-Swipes
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 md:p-8 border-b border-gray-100 bg-gray-50/50">
          <h2 className="text-xl font-semibold text-gray-900">Pending Verification Requests</h2>
        </div>
        
        <div className="p-0">
          {loading ? (
            <div className="p-12 text-center text-gray-500 flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mb-4"></div>
              Loading applications...
            </div>
          ) : applications.length === 0 ? (
            <div className="p-16 text-center">
              <div className="w-16 h-16 bg-green-50 text-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">All caught up!</h3>
              <p className="text-gray-500">There are no pending teacher applications to review.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {applications.map((app) => (
                <div key={app.id} className="p-6 md:p-8 flex flex-col md:flex-row md:items-start justify-between gap-8 hover:bg-gray-50/50 transition-colors">
                  <div className="space-y-5 flex-1">
                    <div>
                      <h3 className="font-bold text-gray-900 text-xl tracking-tight">{app.users?.name || 'Unknown User'}</h3>
                      <p className="text-primary-600 text-sm font-medium">{app.users?.email}</p>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                        <span className="text-xs text-gray-400 uppercase tracking-wider font-bold block mb-1">Experience</span>
                        <span className="font-semibold text-gray-900">{app.experience_years} Years</span>
                      </div>
                      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                        <span className="text-xs text-gray-400 uppercase tracking-wider font-bold block mb-2">Expertise Areas</span>
                        <div className="flex flex-wrap gap-1.5">
                          {app.expertise_areas?.map((area: string, i: number) => (
                            <span key={i} className="px-2.5 py-1 bg-primary-50 text-primary-700 rounded-md text-xs font-semibold">{area}</span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2">
                      {app.degree_url && (
                        <a href={app.degree_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors">
                          <ExternalLink className="w-4 h-4 mr-2 text-gray-500" /> View Primary Document
                        </a>
                      )}
                      {app.certification_urls?.map((url: string, i: number) => (
                        <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors">
                          <ExternalLink className="w-4 h-4 mr-2 text-gray-500" /> View Additional Cert
                        </a>
                      ))}
                    </div>
                    
                    {app.additional_info && (
                      <div className="text-sm text-gray-600 bg-amber-50/50 p-4 border border-amber-100 rounded-xl italic">
                        <span className="font-semibold not-italic block mb-1 text-amber-800">Additional Notes:</span>
                        {app.additional_info}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex sm:flex-row md:flex-col gap-3 min-w-[140px] pt-2">
                    <button 
                      onClick={() => handleApprove(app.id, app.user_id)}
                      className="flex-1 flex items-center justify-center px-5 py-3 bg-gray-900 hover:bg-black text-white rounded-xl transition-all shadow-sm hover:shadow active:scale-[0.98] font-medium"
                    >
                      <Check className="w-4 h-4 mr-2" /> Approve
                    </button>
                    <button 
                      onClick={() => handleReject(app.id, app.user_id)}
                      className="flex-1 flex items-center justify-center px-5 py-3 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:text-red-600 hover:border-red-200 rounded-xl transition-all active:scale-[0.98] font-medium"
                    >
                      <X className="w-4 h-4 mr-2" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
