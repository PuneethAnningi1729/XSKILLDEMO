'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { User } from '@/lib/types'
import { Send, ArrowLeft, MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { format, isToday, isYesterday } from 'date-fns'

interface MessageItem {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  read: boolean
  created_at: string
}

export default function ConversationPage() {
  const { user } = useAuth()
  const params = useParams()
  const conversationId = params.conversationId as string
  const [messages, setMessages] = useState<MessageItem[]>([])
  const [otherUser, setOtherUser] = useState<User | null>(null)
  const [newMessage, setNewMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (user && conversationId) {
      fetchConversation()
      fetchMessages()
      markAsRead()

      const channel = supabase
        .channel(`messages:${conversationId}`)
        .on('postgres_changes', {
          event: 'INSERT', schema: 'public', table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        }, (payload) => {
          setMessages(prev => [...prev, payload.new as MessageItem])
          markAsRead()
        })
        .subscribe()

      return () => { supabase.removeChannel(channel) }
    }
  }, [user, conversationId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchConversation = async () => {
    const { data } = await supabase
      .from('conversations')
      .select('*, match:matches!conversations_match_id_fkey(user1_id, user2_id, user1:users!matches_user1_id_fkey(*), user2:users!matches_user2_id_fkey(*))')
      .eq('id', conversationId).single()
    if (data?.match) {
      setOtherUser(data.match.user1_id === user?.id ? data.match.user2 : data.match.user1)
    }
    setLoading(false)
  }

  const fetchMessages = async () => {
    const { data } = await supabase
      .from('messages').select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
    setMessages(data || [])
  }

  const markAsRead = async () => {
    if (!user) return
    await supabase.from('messages')
      .update({ read: true })
      .eq('conversation_id', conversationId)
      .neq('sender_id', user.id).eq('read', false)
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !newMessage.trim()) return
    setSending(true)
    try {
      await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: newMessage.trim(),
      })
      setNewMessage('')
      inputRef.current?.focus()
    } catch (error) {
      console.error('Error sending:', error)
    } finally {
      setSending(false)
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
    <div className="h-[calc(100vh-8rem)] flex flex-col bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex items-center gap-3">
        <Link href="/dashboard/messages" className="p-1 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-accent-400 flex items-center justify-center text-white font-bold">
          {(otherUser?.name || otherUser?.email)?.[0]?.toUpperCase() || '?'}
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900">{otherUser?.name || 'Anonymous'}</h3>
          <p className="text-xs text-gray-500 capitalize">{otherUser?.user_role}</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
        {messages.length === 0 && (
          <div className="text-center py-12">
            <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">Say hello!</p>
          </div>
        )}
        {messages.map((msg, i) => {
          const isMe = msg.sender_id === user?.id
          const showDate = i === 0 || format(new Date(messages[i - 1].created_at), 'yyyy-MM-dd') !== format(new Date(msg.created_at), 'yyyy-MM-dd')
          return (
            <div key={msg.id}>
              {showDate && (
                <div className="text-center my-4">
                  <span className="px-3 py-1 bg-gray-200 text-gray-600 rounded-full text-xs">{
                    isToday(new Date(msg.created_at)) ? 'Today' :
                    isYesterday(new Date(msg.created_at)) ? 'Yesterday' :
                    format(new Date(msg.created_at), 'MMMM dd, yyyy')
                  }</span>
                </div>
              )}
              <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl ${
                  isMe
                    ? 'bg-gradient-to-r from-primary-500 to-primary-600 text-white rounded-br-md'
                    : 'bg-white text-gray-900 border border-gray-200 rounded-bl-md shadow-sm'
                }`}>
                  <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                  <p className={`text-[10px] mt-1 ${isMe ? 'text-white/60' : 'text-gray-400'}`}>
                    {format(new Date(msg.created_at), 'h:mm a')}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={sendMessage} className="p-4 border-t border-gray-200">
        <div className="flex items-center gap-3">
          <input
            ref={inputRef} type="text" value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message..." disabled={sending}
            className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
          />
          <button type="submit" disabled={sending || !newMessage.trim()}
            className="p-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-xl hover:shadow-lg transition-all disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  )
}
