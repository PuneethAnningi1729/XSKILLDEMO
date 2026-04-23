'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { User } from '@/lib/types'
import { MessageCircle, Send, ArrowLeft, Users, Search } from 'lucide-react'
import Link from 'next/link'
import { format, isToday, isYesterday } from 'date-fns'
import { messageCreateSchema } from '@/lib/validations'
import toast from 'react-hot-toast'

interface ConversationItem {
  id: string
  match_id: string
  created_at: string
  match: {
    user1_id: string
    user2_id: string
    user1: User
    user2: User
  }
}

interface MessageItem {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  read: boolean
  created_at: string
}

export default function MessagesPage() {
  const { user } = useAuth()
  const [conversations, setConversations] = useState<ConversationItem[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<MessageItem[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [lastMessages, setLastMessages] = useState<Record<string, MessageItem>>({})
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (user) fetchConversations()
  }, [user])

  useEffect(() => {
    if (activeConvId) {
      fetchMessages(activeConvId)
      markAsRead(activeConvId)
      const channel = supabase
        .channel(`messages:${activeConvId}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConvId}`,
        }, (payload) => {
          const newMsg = payload.new as MessageItem
          setMessages(prev => [...prev, newMsg])
          if (newMsg.sender_id !== user?.id) {
            markAsRead(activeConvId)
          }
        })
        .subscribe()
      return () => { supabase.removeChannel(channel) }
    }
  }, [activeConvId, user])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchConversations = async () => {
    if (!user) return
    try {
      const { data, error } = await supabase
        .from('conversations')
        .select('*, match:matches!conversations_match_id_fkey(user1_id, user2_id, user1:users!matches_user1_id_fkey(*), user2:users!matches_user2_id_fkey(*))')
        .order('created_at', { ascending: false })
      if (error) throw error

      const convs = (data || []).filter((c: any) =>
        c.match && (c.match.user1_id === user.id || c.match.user2_id === user.id)
      ) as ConversationItem[]
      setConversations(convs)

      // Fetch last message and unread counts for each conversation
      const lastMsgs: Record<string, MessageItem> = {}
      const unread: Record<string, number> = {}
      for (const conv of convs) {
        const { data: msgs } = await supabase
          .from('messages').select('*')
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: false }).limit(1)
        if (msgs && msgs.length > 0) lastMsgs[conv.id] = msgs[0]
        const { count } = await supabase
          .from('messages').select('*', { count: 'exact', head: true })
          .eq('conversation_id', conv.id)
          .eq('read', false).neq('sender_id', user.id)
        unread[conv.id] = count || 0
      }
      setLastMessages(lastMsgs)
      setUnreadCounts(unread)
    } catch (error) {
      console.error('Error fetching conversations:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchMessages = async (convId: string) => {
    const { data, error } = await supabase
      .from('messages').select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true })
    if (!error) setMessages(data || [])
  }

  const markAsRead = async (convId: string) => {
    if (!user) return
    await supabase.from('messages')
      .update({ read: true })
      .eq('conversation_id', convId)
      .neq('sender_id', user.id)
      .eq('read', false)
    setUnreadCounts(prev => ({ ...prev, [convId]: 0 }))
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !activeConvId || !newMessage.trim()) return

    try {
      const validatedData = messageCreateSchema.parse({ content: newMessage.trim() })

      setSending(true)
      const { error } = await supabase.from('messages').insert({
        conversation_id: activeConvId,
        sender_id: user.id,
        content: validatedData.content,
      })
      if (error) throw error
      setNewMessage('')
      inputRef.current?.focus()
    } catch (error: any) {
      if (error.errors) {
        toast.error(error.errors[0].message)
      } else {
        console.error('Error sending message:', error)
        toast.error('Failed to send message')
      }
    } finally {
      setSending(false)
    }
  }

  const getOtherUser = (conv: ConversationItem): User =>
    conv.match.user1_id === user?.id ? conv.match.user2 : conv.match.user1

  const formatMsgTime = (date: string) => {
    const d = new Date(date)
    if (isToday(d)) return format(d, 'h:mm a')
    if (isYesterday(d)) return 'Yesterday'
    return format(d, 'MMM dd')
  }

  const filteredConvs = conversations.filter(conv => {
    if (!searchQuery) return true
    const other = getOtherUser(conv)
    return (other.name || other.email).toLowerCase().includes(searchQuery.toLowerCase())
  })

  const activeConv = conversations.find(c => c.id === activeConvId)
  const activeOtherUser = activeConv ? getOtherUser(activeConv) : null

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="h-[calc(100vh-8rem)] flex bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Conversation List */}
      <div className={`w-full md:w-96 border-r border-gray-200 flex flex-col ${activeConvId ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900 mb-3">Messages</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text" placeholder="Search conversations..."
              value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filteredConvs.length === 0 ? (
            <div className="p-8 text-center">
              <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">No conversations yet</p>
              <Link href="/dashboard/discover" className="text-primary-600 text-sm font-medium mt-2 inline-block">Find matches to chat</Link>
            </div>
          ) : (
            filteredConvs.map(conv => {
              const other = getOtherUser(conv)
              const lastMsg = lastMessages[conv.id]
              const unread = unreadCounts[conv.id] || 0
              return (
                <button
                  key={conv.id} onClick={() => setActiveConvId(conv.id)}
                  className={`w-full flex items-center gap-3 p-4 hover:bg-gray-50 transition-colors text-left border-b border-gray-100 ${activeConvId === conv.id ? 'bg-primary-50 border-l-4 border-l-primary-500' : ''}`}
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-accent-400 flex items-center justify-center text-white font-bold flex-shrink-0">
                    {(other.name || other.email)?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-gray-900 truncate">{other.name || 'Anonymous'}</h4>
                      {lastMsg && <span className="text-xs text-gray-400 flex-shrink-0">{formatMsgTime(lastMsg.created_at)}</span>}
                    </div>
                    <p className="text-sm text-gray-500 truncate">{lastMsg ? lastMsg.content : 'Start chatting!'}</p>
                  </div>
                  {unread > 0 && (
                    <span className="w-5 h-5 bg-primary-500 text-white rounded-full text-xs flex items-center justify-center flex-shrink-0">{unread}</span>
                  )}
                </button>
              )
            })
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className={`flex-1 flex flex-col ${!activeConvId ? 'hidden md:flex' : 'flex'}`}>
        {activeConvId && activeOtherUser ? (
          <>
            {/* Chat Header */}
            <div className="p-4 border-b border-gray-200 flex items-center gap-3 bg-white">
              <button onClick={() => setActiveConvId(null)} className="md:hidden p-1 hover:bg-gray-100 rounded-lg">
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-accent-400 flex items-center justify-center text-white font-bold">
                {(activeOtherUser.name || activeOtherUser.email)?.[0]?.toUpperCase() || '?'}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900">{activeOtherUser.name || 'Anonymous'}</h3>
                <p className="text-xs text-gray-500 capitalize">{activeOtherUser.user_role} • XScore: {activeOtherUser.x_score}</p>
              </div>
              <Link href="/dashboard/courses" className="px-3 py-1.5 bg-primary-500 text-white rounded-lg text-sm hover:bg-primary-600 transition-colors">
                Book Session
              </Link>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
              {messages.length === 0 && (
                <div className="text-center py-12">
                  <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">Say hello to start the conversation!</p>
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
            <form onSubmit={sendMessage} className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-center gap-3">
                <input
                  ref={inputRef} type="text" value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..." disabled={sending}
                  className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                />
                <button type="submit" disabled={sending || !newMessage.trim()}
                  className="p-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-xl hover:shadow-lg transition-all disabled:opacity-50 disabled:hover:shadow-none"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-primary-100 to-accent-100 rounded-full flex items-center justify-center">
                <MessageCircle className="w-10 h-10 text-primary-500" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Your Messages</h3>
              <p className="text-gray-500">Select a conversation to start chatting</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
